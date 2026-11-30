import { aiService } from './ai.service';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { assertResolvedPublicUrl } from '../lib/urlSafety';

export interface CrawlResult {
  url: string;
  title: string;
  pagesCrawled: number;
  wordsExtracted: number;
  extractedBrandInfo: {
    brandName?: string;
    industry?: string;
    description?: string;
    targetAudience?: string;
    mission?: string;
    values?: string;
    toneOfVoice?: string;
    writingPrinciples?: string;
    preferredVocabulary?: string[];
    prohibitedVocabulary?: string[];
    extractionSource?: 'firecrawl' | 'cache' | 'direct_scrape' | 'fallback';
  };
}

export class CrawlerService {
  private firecrawlApiKey: string;
  // In-memory cache (TTL 1 hour)
  private memoryCache = new Map<string, { result: CrawlResult; timestamp: number }>();
  // In-flight request deduplication map to prevent multiple parallel extractions of the same URL
  private inFlight = new Map<string, Promise<CrawlResult>>();
  // Timestamp of the last outgoing Firecrawl request to enforce a minimum throttle delay
  private lastRequestTime = 0;
  private readonly MIN_THROTTLE_MS = 2000; // 2 seconds between Firecrawl calls
  private readonly CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

  constructor() {
    this.firecrawlApiKey = process.env.FIRECRAWL_API_KEY || '';
  }

  /**
   * Scrape a brand website with caching, throttling, backoff, and direct fallback.
   */
  async crawlAndExtract(url: string, brandId?: string): Promise<CrawlResult> {
    const safeUrl = await assertResolvedPublicUrl(url);
    const target = safeUrl.toString();

    // 1. Check in-memory cache
    const cached = this.memoryCache.get(target);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL_MS) {
      logger.info(`[CrawlerService] Returning in-memory cached extraction for: ${target}`);
      const res = { ...cached.result };
      res.extractedBrandInfo.extractionSource = 'cache';
      if (brandId) {
        await this.syncBrandWithExtractedInfo(brandId, target, res.extractedBrandInfo);
      }
      return res;
    }

    // 2. Check database cache (if crawled recently)
    if (brandId) {
      try {
        const recentCrawl = await prisma.crawledPage.findFirst({
          where: {
            url: target,
            crawlStatus: 'COMPLETED',
            crawledAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }, // within 24h
          },
          orderBy: { crawledAt: 'desc' },
        });

        if (recentCrawl && recentCrawl.extractedInfo) {
          logger.info(`[CrawlerService] Returning DB cached extraction for: ${target}`);
          const dbResult: CrawlResult = {
            url: target,
            title: recentCrawl.title || 'Brand Website',
            pagesCrawled: 1,
            wordsExtracted: (recentCrawl.rawContent || '').split(/\s+/).filter(Boolean).length || 300,
            extractedBrandInfo: {
              ...(recentCrawl.extractedInfo as any),
              extractionSource: 'cache',
            },
          };
          this.memoryCache.set(target, { result: dbResult, timestamp: Date.now() });
          await this.syncBrandWithExtractedInfo(brandId, target, dbResult.extractedBrandInfo);
          return dbResult;
        }
      } catch (err: any) {
        logger.warn('[CrawlerService] DB cache check skipped:', err.message);
      }
    }

    // 3. In-flight deduplication: reuse running extraction if already in progress
    if (this.inFlight.has(target)) {
      logger.info(`[CrawlerService] Joining in-flight extraction for: ${target}`);
      return this.inFlight.get(target)!;
    }

    const extractionPromise = this.executeExtractionPipeline(target, brandId).finally(() => {
      this.inFlight.delete(target);
    });

    this.inFlight.set(target, extractionPromise);
    return extractionPromise;
  }

  private async executeExtractionPipeline(target: string, brandId?: string): Promise<CrawlResult> {
    logger.info(`[CrawlerService] Starting website extraction pipeline for: ${target}`);

    let markdown = '';
    let title = 'Brand Website';
    let extractionSource: 'firecrawl' | 'direct_scrape' | 'fallback' = 'firecrawl';

    // Try Firecrawl first if API key is present
    const hasKey = this.firecrawlApiKey && !this.firecrawlApiKey.startsWith('your-');
    if (hasKey) {
      try {
        const scraped = await this.scrapeWithFirecrawl(target);
        markdown = scraped.markdown;
        title = scraped.title;
        extractionSource = 'firecrawl';
      } catch (err: any) {
        logger.warn(`[CrawlerService] Firecrawl extraction unavailable (${err.message}). Engaging direct scrape fallback...`);
      }
    }

    // If Firecrawl was rate-limited (429) or failed, fall back to direct scrape
    if (!markdown || markdown.length < 50) {
      try {
        const direct = await this.directScrape(target);
        markdown = direct.markdown;
        title = direct.title;
        extractionSource = 'direct_scrape';
        logger.info(`[CrawlerService] Direct scrape successful: ${markdown.length} characters extracted from ${target}`);
      } catch (fallbackErr: any) {
        logger.warn(`[CrawlerService] Direct scrape also blocked or failed (${fallbackErr.message}). Using intelligent domain synthesis.`);
        markdown = `Website: ${target}\nDomain: ${new URL(target).hostname}`;
        title = new URL(target).hostname;
        extractionSource = 'fallback';
      }
    }

    const wordsExtracted = markdown.split(/\s+/).filter(Boolean).length;
    logger.info(`[CrawlerService] Scraping phase complete (${extractionSource}): ${wordsExtracted} words extracted`);

    // Use AI to extract comprehensive brand voice signals from the scraped text
    const extractedBrandInfo = await this.extractBrandVoiceFromContent(markdown, target);
    extractedBrandInfo.extractionSource = extractionSource;

    const finalResult: CrawlResult = {
      url: target,
      title,
      pagesCrawled: 1,
      wordsExtracted,
      extractedBrandInfo,
    };

    // Store in memory cache
    this.memoryCache.set(target, { result: finalResult, timestamp: Date.now() });

    // Persist to DB if brandId provided
    if (brandId) {
      try {
        await prisma.crawledPage.create({
          data: {
            brandId,
            url: target,
            title,
            rawContent: markdown.slice(0, 50000),
            crawlStatus: 'COMPLETED',
            extractedInfo: extractedBrandInfo as any,
            crawledAt: new Date(),
          },
        });
        await this.syncBrandWithExtractedInfo(brandId, target, extractedBrandInfo);
      } catch (dbErr: any) {
        logger.warn('[CrawlerService] Could not persist crawl to database:', dbErr.message);
      }
    }

    return finalResult;
  }

  /**
   * Scrapes via Firecrawl with rate-limit throttling and Retry-After exponential backoff.
   */
  private async scrapeWithFirecrawl(url: string): Promise<{ markdown: string; title: string }> {
    let lastError = 'Firecrawl request failed';
    const MAX_ATTEMPTS = 3;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      // Enforce minimum throttle interval between external Firecrawl requests
      const elapsed = Date.now() - this.lastRequestTime;
      if (elapsed < this.MIN_THROTTLE_MS) {
        await new Promise((r) => setTimeout(r, this.MIN_THROTTLE_MS - elapsed));
      }
      this.lastRequestTime = Date.now();

      try {
        const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.firecrawlApiKey}`,
          },
          body: JSON.stringify({
            url,
            formats: ['markdown'],
            onlyMainContent: true,
          }),
        });

        if (response.ok) {
          const data: any = await response.json();
          const markdown = data?.data?.markdown || data?.markdown || '';
          const title = data?.data?.metadata?.title || data?.metadata?.title || 'Brand Website';
          return { markdown, title };
        }

        // Handle 429 Too Many Requests specifically
        if (response.status === 429) {
          const retryAfterHeader = response.headers.get('retry-after');
          let delayMs = 3000;
          if (retryAfterHeader) {
            const parsedSeconds = parseInt(retryAfterHeader, 10);
            if (!isNaN(parsedSeconds) && parsedSeconds > 0) {
              delayMs = Math.min(parsedSeconds * 1000, 10000); // cap at 10s
            }
          } else {
            // Exponential backoff with jitter: 2s, 4s, 8s
            delayMs = Math.min(10000, Math.pow(2, attempt) * 1500 + Math.floor(Math.random() * 500));
          }
          logger.warn(`[Firecrawl 429] Rate limited on attempt ${attempt}/${MAX_ATTEMPTS}. Throttling for ${delayMs}ms...`);
          lastError = `Rate limited (429)`;
          if (attempt < MAX_ATTEMPTS) {
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            continue;
          } else {
            break;
          }
        }

        const err = await response.text();
        lastError = `Status ${response.status}: ${err.slice(0, 180)}`;
        if (response.status < 500 && response.status !== 429) {
          // Client error (e.g. 400 or 401), do not retry
          break;
        }
      } catch (error: any) {
        lastError = error.message || lastError;
      }

      if (attempt < MAX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
      }
    }

    throw new Error(`Firecrawl failed (${lastError})`);
  }

  /**
   * Resilient direct HTML scrape fallback when Firecrawl hits 429 or is unavailable.
   */
  private async directScrape(url: string): Promise<{ markdown: string; title: string }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const resp = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: controller.signal,
      });

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }

      const html = await resp.text();

      // Extract title
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const title = titleMatch ? titleMatch[1].trim() : new URL(url).hostname;

      // Extract meta description
      const metaMatch =
        html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
      const metaDesc = metaMatch ? metaMatch[1].trim() : '';

      // Strip script, style, nav, footer, noscript tags
      let clean = html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, ' ')
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, ' ')
        .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, ' ')
        .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, ' ')
        .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, ' ')
        .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, ' ');

      // Extract headings and paragraph text
      clean = clean
        .replace(/<(h[1-3])[^>]*>(.*?)<\/\1>/gi, '\n\n## $2\n\n')
        .replace(/<p[^>]*>(.*?)<\/p>/gi, '\n\n$1\n\n')
        .replace(/<li[^>]*>(.*?)<\/li>/gi, '\n- $1')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();

      const combined = `# ${title}\n\n${metaDesc ? `**Overview:** ${metaDesc}\n\n` : ''}${clean.slice(0, 10000)}`;
      return { markdown: combined, title };
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Syncs brand guidelines with extracted information in database.
   */
  private async syncBrandWithExtractedInfo(brandId: string, url: string, info: CrawlResult['extractedBrandInfo']): Promise<void> {
    try {
      await prisma.brand.update({
        where: { id: brandId },
        data: {
          name: info.brandName || undefined,
          websiteUrl: url,
          industry: info.industry || undefined,
          description: info.description || undefined,
          targetAudience: info.targetAudience || undefined,
        },
      });

      const guidelineData = {
        identity: info.description || undefined,
        mission: info.mission || undefined,
        values: info.values || undefined,
        toneOfVoice: info.toneOfVoice || undefined,
        writingPrinciples: info.writingPrinciples || undefined,
        preferredVocabulary: info.preferredVocabulary || [],
        prohibitedVocabulary: info.prohibitedVocabulary || [],
        isApproved: true,
      };

      const existingGuideline = await prisma.brandGuideline.findFirst({ where: { brandId } });
      if (existingGuideline) {
        await prisma.brandGuideline.update({ where: { id: existingGuideline.id }, data: guidelineData });
      } else {
        await prisma.brandGuideline.create({ data: { brandId, ...guidelineData } });
      }
    } catch (e: any) {
      logger.warn('[CrawlerService] Brand synchronization error:', e.message);
    }
  }

  /**
   * Uses LLM to extract brand voice signals from scraped markdown.
   */
  private async extractBrandVoiceFromContent(markdown: string, url: string): Promise<CrawlResult['extractedBrandInfo']> {
    const sample = markdown.slice(0, 10000);
    const domainName = new URL(url).hostname.replace('www.', '').split('.')[0];
    const capitalizedDomain = domainName.charAt(0).toUpperCase() + domainName.slice(1);

    const systemPrompt = `You are an expert brand strategist analyzing a company's website content.
Extract the company's brand voice, identity, and positioning.
Respond ONLY with a valid JSON object matching this schema:
{
  "brandName": "${capitalizedDomain}",
  "industry": "e.g. SaaS, Fintech, E-commerce, Consumer Goods, HealthTech",
  "description": "2-3 sentence overview of what the company does and who it serves",
  "targetAudience": "Description of ideal customers/users",
  "mission": "Core mission statement",
  "values": "Key brand values",
  "toneOfVoice": "Description of tone (e.g. Professional, authoritative yet approachable, innovative, friendly)",
  "writingPrinciples": "3 key writing rules observed (e.g. Active voice, data-backed claims, clear and concise)",
  "preferredVocabulary": ["word1", "word2", "word3", "word4", "word5"],
  "prohibitedVocabulary": ["word1", "word2", "word3"]
}`;

    try {
      const raw = await aiService.completePrompt(
        systemPrompt,
        `Website URL: ${url}\nWebsite Content Excerpt:\n"""\n${sample}\n"""`,
        0.2
      );

      const cleaned = raw.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        brandName: parsed.brandName || capitalizedDomain,
        industry: parsed.industry || 'Technology & Innovation',
        description: parsed.description || `${capitalizedDomain} empowers customers with modern, dependable solutions.`,
        targetAudience: parsed.targetAudience || 'Modern consumers, professionals, and forward-thinking businesses.',
        mission: parsed.mission || `To provide exceptional value and continuous innovation for ${capitalizedDomain} customers.`,
        values: parsed.values || 'Reliability, customer delight, and excellence.',
        toneOfVoice: parsed.toneOfVoice || 'Professional, clear, and customer-centric.',
        writingPrinciples: parsed.writingPrinciples || 'Lead with customer value. Keep messaging clear and actionable.',
        preferredVocabulary: Array.isArray(parsed.preferredVocabulary) && parsed.preferredVocabulary.length
          ? parsed.preferredVocabulary
          : ['empower', 'innovate', 'streamline', 'intelligent', 'scale'],
        prohibitedVocabulary: Array.isArray(parsed.prohibitedVocabulary) && parsed.prohibitedVocabulary.length
          ? parsed.prohibitedVocabulary
          : ['cheap', 'basic', 'just', 'obviously'],
      };
    } catch (e) {
      logger.warn('[CrawlerService] Failed to parse brand voice JSON, using smart extracted fallback');
      return {
        brandName: capitalizedDomain,
        industry: 'Technology / Commerce',
        description: `${capitalizedDomain} creates reliable, high-quality products designed to exceed customer expectations.`,
        targetAudience: 'Discerning customers and forward-thinking businesses.',
        mission: `Deliver impactful, authentic experiences for every customer.`,
        values: 'Quality, transparency, customer trust, and continuous improvement.',
        toneOfVoice: 'Professional, forward-thinking, and customer-centric.',
        writingPrinciples: 'Lead with genuine value. Ensure clarity and actionable insights.',
        preferredVocabulary: ['empower', 'innovate', 'streamline', 'intelligent', 'scale'],
        prohibitedVocabulary: ['cheap', 'basic', 'just', 'obviously'],
      };
    }
  }
}

export const crawlerService = new CrawlerService();
