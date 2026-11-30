import { logger } from '../lib/logger';
import { langchainService } from './langchain.service';

export interface GenerationParams {
  platform: string;
  contentType?: string;
  tone?: string;
  contentLength?: 'short' | 'medium' | 'comprehensive'; // Content depth & length
  topic: string; // The primary subject/product/service
  productDescription?: string; // User-defined description & value proposition
  campaign?: string;
  audience?: string;
  keywords?: string[] | string;
  cta?: string;
  instructions?: string;
  brandId?: string;
  memoryContext?: string;
  brandName?: string;
  brandIdentity?: string;
  toneOfVoice?: string;
  preferredVocabulary?: string[];
  prohibitedVocabulary?: string[];
  writingPrinciples?: string;
}

export interface StructuredContent {
  headline: string;
  mainCaption: string;
  keyBenefits: string[];
  cta: string;
  hashtags: string[];
}

export interface GenerationOutput {
  content: string; // Full formatted copy ready to copy/publish
  structured: StructuredContent;
  headline: string;
  mainCaption: string;
  keyBenefits: string[];
  cta: string;
  hashtags: string[];
  variations: string[];
  provider: 'GROQ' | 'GEMINI';
  model: string;
  tokensUsed: number;
}

export class AIService {
  /**
   * Main generation method. LangChain calls Groq first and falls back to Gemini.
   * Relevance validation retries once when the draft drifts off topic.
   */
  async generate(params: GenerationParams, isRetry = false): Promise<GenerationOutput> {
    const validatedCta = this.getValidatedCta(params.topic, params.cta, params.platform);
    const filteredKeywords = this.filterRelevantKeywords(params.topic, params.keywords);

    const systemPrompt = this.buildSystemPrompt(params, validatedCta, filteredKeywords, isRetry);
    const userPrompt = this.buildUserPrompt(params, validatedCta, filteredKeywords);

    logger.info(`Generating content via LangChain for topic: "${params.topic}" [${params.platform}]`);
    const completion = await langchainService.complete(systemPrompt, userPrompt, isRetry ? 0.3 : 0.6);
    const rawOutput = {
      rawContent: completion.text,
      tokensUsed: completion.tokensUsed,
      provider: completion.provider,
      model: completion.model,
    };

    // Parse structured output
    const parsed = this.parseStructuredOutput(rawOutput.rawContent, params, validatedCta, rawOutput.tokensUsed);

    // Validate relevance
    const relevance = this.validateRelevance(parsed.content, params.topic);
    if (!relevance.isRelevant && !isRetry) {
      logger.warn(`Content relevance validation failed: ${relevance.reason}. Triggering self-correction retry...`);
      return this.generate(params, true);
    }

    return {
      content: parsed.content,
      structured: parsed.structured,
      headline: parsed.structured.headline,
      mainCaption: parsed.structured.mainCaption,
      keyBenefits: parsed.structured.keyBenefits,
      cta: parsed.structured.cta,
      hashtags: parsed.structured.hashtags,
      variations: parsed.variations,
      provider: rawOutput.provider,
      model: rawOutput.model,
      tokensUsed: rawOutput.tokensUsed,
    };
  }

  /**
   * Validate Call to Action based on topic and platform
   */
  getValidatedCta(topic: string, requestedCta?: string, platform?: string): string {
    const lowerTopic = (topic || '').toLowerCase();
    const isFootwearOrApparel = /shoe|sneaker|boot|runner|apparel|clothing|jacket|shirt|wear|fashion|watch|bag|backpack|accessory|coffee|drink|food|snack|product/i.test(lowerTopic);
    const isSaasOrSoftware = /software|saas|platform|api|tool|cloud|automation|workflow|app|dashboard|crm|analytics|b2b/i.test(lowerTopic);

    // If requested CTA exists, check for severe mismatch
    if (requestedCta && requestedCta.trim()) {
      const lowerReq = requestedCta.toLowerCase();
      if (isFootwearOrApparel && (lowerReq.includes('free trial') || lowerReq.includes('demo') || lowerReq.includes('install'))) {
        return 'Shop Now';
      }
      if (isSaasOrSoftware && (lowerReq.includes('fit') || lowerReq.includes('pair'))) {
        return 'Start Free Trial';
      }
      return requestedCta.trim();
    }

    // Smart defaults
    if (isFootwearOrApparel) {
      if (/shoe|sneaker|boot|runner/i.test(lowerTopic)) return 'Find Your Fit';
      return 'Shop Now';
    }
    if (isSaasOrSoftware) {
      return 'Start Free Trial';
    }
    return 'Learn More';
  }

  /**
   * Filter out irrelevant B2B/enterprise software keywords when the product is consumer/physical
   */
  filterRelevantKeywords(topic: string, keywords?: string[] | string): string[] {
    if (!keywords) return [];
    const list = Array.isArray(keywords)
      ? keywords
      : keywords.split(/[,;]/).map((k) => k.trim()).filter(Boolean);

    const lowerTopic = (topic || '').toLowerCase();
    const isPhysicalProduct = /shoe|sneaker|boot|runner|apparel|clothing|fashion|watch|bag|backpack|coffee|food|drink|goods/i.test(lowerTopic);

    return list.filter((kw) => {
      const lowerKw = kw.toLowerCase();
      if (isPhysicalProduct) {
        if (/workflow automation|api integration|enterprise saas|b2b software|operations teams|cloud infrastructure/i.test(lowerKw)) {
          return false;
        }
      }
      return true;
    });
  }

  /**
   * Check if generated content discusses the actual topic without placeholder artifacts
   */
  validateRelevance(content: string, topic: string): { isRelevant: boolean; reason?: string } {
    const lowerContent = content.toLowerCase();
    const lowerTopic = (topic || '').toLowerCase();

    // 1. Check for banned placeholders
    const placeholders = ['example.com', 'placeholder', '[insert', 'lorem ipsum', 'brandvoice.ai/docs', 'documentation page'];
    for (const p of placeholders) {
      if (lowerContent.includes(p)) {
        return { isRelevant: false, reason: `Contains forbidden placeholder: "${p}"` };
      }
    }

    // 2. Check for core topic words
    const words = lowerTopic
      .split(/\s+/)
      .map((w) => w.replace(/[^a-z0-9]/g, ''))
      .filter((w) => w.length > 2 && !['for', 'the', 'and', 'with', 'our', 'new', 'launch', 'all'].includes(w));

    if (words.length > 0) {
      const mentionsTopic = words.some((w) => lowerContent.includes(w));
      if (!mentionsTopic) {
        return { isRelevant: false, reason: `Does not mention core subject "${topic}"` };
      }
    }

    // 3. Disallow SaaS boilerplate on consumer goods
    if (/shoe|sneaker|boot|runner|apparel|clothing/i.test(lowerTopic)) {
      if (/workflow automation|operations teams eliminate friction|enterprise automation platform/i.test(lowerContent)) {
        return { isRelevant: false, reason: 'Injected enterprise software boilerplate into shoe product copy' };
      }
    }

    return { isRelevant: true };
  }

  private buildSystemPrompt(params: GenerationParams, cta: string, keywords: string[], isRetry = false): string {
    const brandName = params.brandName || 'BrandVoice AI';
    const brandIdentity = params.brandIdentity || 'A leading innovative brand committed to excellence.';
    const toneOfVoice = params.toneOfVoice || 'Professional, engaging, direct, and customer-focused.';
    const writingPrinciples = params.writingPrinciples || 'Lead with value. Keep sentences crisp and punchy. Eliminate corporate fluff.';
    const preferredVocab = params.preferredVocabulary?.length ? params.preferredVocabulary.join(', ') : '';
    const prohibitedVocab = params.prohibitedVocabulary?.length ? params.prohibitedVocabulary.join(', ') : 'cheap, basic, obviously';

    const lengthInstruction =
      params.contentLength === 'short'
        ? 'CONTENT LENGTH: Short & Punchy (~150-250 words). High impact, immediate value, direct action.'
        : params.contentLength === 'medium'
        ? 'CONTENT LENGTH: Standard / Balanced (~350-550 words). Well-developed paragraphs, clear structure, actionable details.'
        : 'CONTENT LENGTH: Detailed & Comprehensive (~600-1000 words). Provide thorough explanations, proper headings, subheadings, real-world examples, and structured takeaways.';

    return `You are BrandVoice AI, an elite marketing copywriter and brand director.
You write publication-ready, deeply informative, and high-converting marketing copy for global brands.

${isRetry ? '⚠️ CRITICAL CORRECTION: The previous output failed relevance validation. You MUST write strictly and exclusively about "' + params.topic + '". DO NOT discuss software, documentation, or placeholders.' : ''}

CORE PRINCIPLES:
1. INFORMATIVE, DETAILED & MEANINGFUL CONTENT:
   - NEVER generate short, generic, superficial responses.
   - Provide concrete value, clear explanations, logical flow, and actionable substance.
   - Use simple, natural, and professional language that users can easily understand and trust.
   - Forbid robotic AI clichés ("in today's fast-paced world", "delve", "testament", "tapestry").
   - ${lengthInstruction}

2. STRUCTURED FORMATTING (HEADINGS, EXAMPLES & BULLETS):
   - Include proper headings, subheadings, well-developed paragraphs, real-world examples, and bullet points.
   - Tailor the structure perfectly to the chosen channel (${params.platform.toUpperCase()}).

3. TOPIC PRIORITY (ABSOLUTE RULE):
   - The user's Topic / Product is: "${params.topic}".
   - "${params.topic}" IS THE PRIMARY AND EXCLUSIVE SUBJECT of this copy.
   - The brand context (${brandName}) specifies HOW you speak (tone, personality, brand values). It NEVER replaces WHAT product you are selling.
   - If the product is "${params.topic}" (e.g. Handmade Ceramic Coffee Mug), write exclusively about that product.

4. CONTEXT-AWARE CTA:
   - Use the appropriate Call to Action for this product: "${cta}".

5. BRAND VOICE GUIDELINES:
   - Brand: ${brandName}
   - Persona & Identity: ${brandIdentity}
   - Tone of Voice: ${toneOfVoice} (Target Tone Setting: ${params.tone || 'Professional'})
   - Writing Principles: ${writingPrinciples}
   ${preferredVocab ? `- Naturally weave in brand words where suitable: [${preferredVocab}]` : ''}
   ${prohibitedVocab ? `- STRICTLY AVOID prohibited words: [${prohibitedVocab}]` : ''}

PLATFORM INSTRUCTIONS (${params.platform.toUpperCase()}):
${this.getPlatformInstructions(params.platform, params.contentLength || 'comprehensive')}

OUTPUT FORMAT:
You MUST respond with ONLY a valid, parseable JSON object matching this exact schema:
{
  "headline": "A scroll-stopping hook or title",
  "mainCaption": "Detailed, highly informative, and structured copy body with proper subheadings, paragraphs, examples, and formatting tailored to ${params.platform}",
  "keyBenefits": [
    "Key benefit or selling point 1 with practical context",
    "Key benefit or selling point 2 with practical context",
    "Key benefit or selling point 3 with practical context",
    "Key benefit or selling point 4 with practical context"
  ],
  "cta": "${cta}",
  "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"],
  "variations": [
    {
      "headline": "Alternative Variation 1 Headline",
      "mainCaption": "Alternative Variation 1 detailed caption text",
      "cta": "${cta}"
    },
    {
      "headline": "Alternative Variation 2 Headline",
      "mainCaption": "Alternative Variation 2 detailed caption text",
      "cta": "${cta}"
    }
  ]
}`;
  }

  private buildUserPrompt(params: GenerationParams, cta: string, keywords: string[]): string {
    let prompt = `PRODUCT / SERVICE / SUBJECT: ${params.topic}\n`;
    if (params.productDescription) prompt += `PRODUCT DETAILS & VALUE PROPOSITION: ${params.productDescription}\n`;
    if (params.campaign) prompt += `CAMPAIGN OBJECTIVE: ${params.campaign}\n`;
    if (params.audience) prompt += `TARGET AUDIENCE: ${params.audience}\n`;
    if (params.contentLength) prompt += `REQUESTED DEPTH: ${params.contentLength.toUpperCase()}\n`;
    if (keywords.length > 0) prompt += `RELEVANT KEYWORDS / SELLING POINTS: ${keywords.join(', ')}\n`;
    prompt += `CALL TO ACTION: ${cta}\n`;
    if (params.instructions) prompt += `ADDITIONAL INSTRUCTIONS: ${params.instructions}\n`;
    if (params.memoryContext) {
      prompt += `\nBRAND MEMORY (follow approved examples and avoid patterns marked rejected):\n${params.memoryContext}\n`;
    }
    return prompt;
  }

  private getPlatformInstructions(platform: string, length = 'comprehensive'): string {
    const isShort = length === 'short';
    const isLong = length === 'comprehensive';

    switch (platform.toUpperCase()) {
      case 'INSTAGRAM':
        return `- High-aesthetic Instagram caption with engaging emojis, line breaks, and clear spacing.\n- First line MUST be an irresistible scroll-stopping hook with emojis (e.g. ✨, 🔥, or ⚡).\n- Write 3-4 conversational, relatable paragraphs with breathing room between them.\n- Include bulleted feature and benefit highlights using visual markers (e.g. ✨ or 🤍).\n- Include a decisive Call to Action mentioning "link in bio" and an engagement prompt (e.g. "Drop your thoughts below! 👇").\n- 5-8 relevant hashtags.`;
      case 'LINKEDIN':
        return `- Professional, visionary, and high-engagement LinkedIn post formatting.\n- Opening hook (1-2 punchy lines) that stops the feed scroll before the 'see more' fold.\n- Use short paragraphs (1-2 sentences each) with blank lines between them for maximum readability.\n- Clean bulleted takeaways or actionable recommendations with bullet markers like 📌 or 👉.\n- Conclude with a thought-provoking engagement question to stimulate comments (e.g. "What's your take on this? Drop your thoughts below! 👇").\n- 3-5 professional hashtags.`;
      case 'TWITTER':
      case 'X':
        return '- High-impact, punchy micro-copy.\n- Immediate hook with a clear takeaway, 2 core benefits, and direct CTA.\n- 2-3 focused hashtags.';
      case 'EMAIL':
        return `- High-converting email copy with a captivating Subject Line and Preview Text.\n- Warm, personalized greeting.\n- Engaging story establishing the problem and why existing options fall short.\n- ${isLong ? '3-4' : '2-3'} substantive paragraphs detailing the solution with a concrete scenario or proof.\n- 3-5 bulleted highlights of what the customer gains.\n- Prominent, decisive Call to Action button/link and friendly sign-off.`;
      case 'BLOG':
        return `- In-depth, SEO-optimized blog post / article with a compelling H1 title.\n- Engaging introductory hook introducing the problem and setting the stage.\n- 3-4 structured sections, each with a clear H2/H3 subheading and 2-3 informative paragraphs.\n- Concrete real-world examples, use cases, and actionable takeaways.\n- Bulleted best practices / key highlights.\n- Strong summary conclusion with an inspiring Call to Action.`;
      case 'ECOMMERCE':
      case 'PRODUCT':
        return `- Comprehensive, high-converting product description.\n- Compelling product title and sensory hook.\n- Problem-and-solution narrative explaining who this product is for and how it transforms their daily experience.\n- Detailed feature-to-benefit breakdown with 4-5 descriptive bullet points.\n- Practical details (usage, materials, specifications, or craftsmanship).\n- Decisive, persuasive CTA to purchase or explore.`;
      case 'WEBSITE':
      case 'LANDING':
        return `- High-converting website landing page copy.\n- Hero Section: High-impact H1 headline, subheadline, and value proposition paragraph.\n- 3 Core Feature Pillars with descriptive subheads and bulleted benefits.\n- Practical real-world application / customer benefit narrative.\n- Primary and secondary Calls to Action.`;
      case 'CAMPAIGN':
        return `- Strategic marketing campaign copy.\n- Overarching campaign theme and emotional hook.\n- Core messaging pillars and target audience value narrative.\n- Multi-angle promotional copy with clear bulleted value points.\n- Direct conversion Call to Action.`;
      case 'REWRITE':
      default:
        return '- Polish, elevate, and expand the content while keeping the core subject intact.\n- Sharpen rhythm, tone, and persuasive power according to brand guidelines.\n- Format with clear paragraphs, subheadings, and bullet points where helpful.';
    }
  }

  private extractField(jsonStr: string, fieldName: string): string | null {
    const regex = new RegExp(`"${fieldName}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, 's');
    const match = jsonStr.match(regex);
    if (match && match[1]) {
      return match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
    const regexLoose = new RegExp(`"${fieldName}"\\s*:\\s*"([\\s\\S]*?)"\\s*(?:,\\s*"|\\n\\s*"|}$)`);
    const matchLoose = jsonStr.match(regexLoose);
    if (matchLoose && matchLoose[1]) {
      return matchLoose[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
    }
    return null;
  }

  private extractArrayField(jsonStr: string, fieldName: string): string[] {
    const regex = new RegExp(`"${fieldName}"\\s*:\\s*\\[([\\s\\S]*?)\\]`);
    const match = jsonStr.match(regex);
    if (!match || !match[1]) return [];
    const items = match[1].match(/"((?:[^"\\\\]|\\\\.)*)"/g);
    if (items) {
      return items.map((i) => i.replace(/^"|"$/g, '').replace(/\\"/g, '"').trim()).filter(Boolean);
    }
    return match[1]
      .split('\n')
      .map((line) => line.replace(/^[\s,"'•-]+|[\s,"']+$/g, '').trim())
      .filter((line) => line.length > 2);
  }

  private formatFullCopy(structured: StructuredContent, platform: string): string {
    const { headline, mainCaption, keyBenefits, cta, hashtags } = structured;
    const p = platform.toUpperCase();
    const tagList = hashtags?.length ? hashtags.join(' ') : '';

    if (p === 'LINKEDIN') {
      const linkedInBullets = keyBenefits?.length
        ? keyBenefits.map((b) => `📌 ${b}`).join('\n')
        : '';

      return `${headline}

${mainCaption}

Here are the key takeaways:
${linkedInBullets}

💬 What's your perspective on this? How does your team approach it? Drop your thoughts in the comments below! 👇

👉 ${cta}

${tagList}`.trim();
    }

    if (p === 'INSTAGRAM') {
      const instaBullets = keyBenefits?.length
        ? keyBenefits.map((b) => `✨ ${b}`).join('\n')
        : '';

      const isShopping = /shop|buy|order|cart|get|claim/i.test(cta);
      const actionText = isShopping ? 'shop now' : 'learn more';

      return `✨ ${headline} ✨

${mainCaption}

Here's why you'll love it:
${instaBullets}

👇 What do you think? Drop a comment below!
📲 Tap the link in our bio to ${actionText}: ${cta}

.
.
.
${tagList}`.trim();
    }

    if (p === 'TWITTER' || p === 'X') {
      const tweetBullets = keyBenefits?.length
        ? keyBenefits.slice(0, 3).map((b) => `• ${b}`).join('\n')
        : '';
      return `${headline}

${mainCaption}

${tweetBullets ? `${tweetBullets}\n\n` : ''}🔗 ${cta}

${tagList}`.trim();
    }

    if (p === 'EMAIL') {
      const emailBullets = keyBenefits?.length
        ? keyBenefits.map((b) => `✔ ${b}`).join('\n')
        : '';
      return `Subject: ${headline}
Preview: The latest update from our team.

Hi there,

${mainCaption}

Here's what this means for you:
${emailBullets}

👉 [ ${cta} ]

Best regards,
The Team`.trim();
    }

    if (p === 'ECOMMERCE' || p === 'PRODUCT') {
      const productBullets = keyBenefits?.length
        ? keyBenefits.map((b) => `• ${b}`).join('\n')
        : '';
      return `${headline}

${mainCaption}

### ✨ Key Product Highlights:
${productBullets}

🛍️ ${cta}`.trim();
    }

    if (p === 'BLOG') {
      const blogBullets = keyBenefits?.length
        ? keyBenefits.map((b) => `• ${b}`).join('\n')
        : '';
      return `# ${headline}

${mainCaption}

### 💡 Key Takeaways:
${blogBullets}

---
**Ready to explore?** 👉 ${cta}`.trim();
    }

    if (p === 'WEBSITE' || p === 'LANDING') {
      const webBullets = keyBenefits?.length
        ? keyBenefits.map((b) => `• ${b}`).join('\n')
        : '';
      return `# ${headline}

${mainCaption}

### 🚀 Core Value Highlights:
${webBullets}

👉 ${cta}`.trim();
    }

    if (p === 'CAMPAIGN') {
      const campBullets = keyBenefits?.length
        ? keyBenefits.map((b) => `• ${b}`).join('\n')
        : '';
      return `### 🎯 Campaign: ${headline}

${mainCaption}

Key Highlights:
${campBullets}

🚀 ${cta}

${tagList}`.trim();
    }

    // Default / Rewrite
    const defaultBullets = keyBenefits?.length
      ? keyBenefits.map((b) => `• ${b}`).join('\n')
      : '';
    return `${headline}\n\n${mainCaption}\n\n${defaultBullets ? `${defaultBullets}\n\n` : ''}👉 ${cta}\n\n${tagList}`.trim();
  }

  private parseStructuredOutput(
    raw: string,
    params: GenerationParams,
    validatedCta: string,
    tokensUsed: number
  ): { content: string; structured: StructuredContent; variations: string[] } {
    const cleanJson = raw.replace(/```json/g, '').replace(/```/g, '').trim();

    let headline = '';
    let mainCaption = '';
    let keyBenefits: string[] = [];
    let cta = validatedCta;
    let hashtags: string[] = [];
    const variations: string[] = [];
    let parsedSuccessfully = false;

    // 1. Try standard JSON.parse first
    try {
      const parsed = JSON.parse(cleanJson);
      headline = parsed.headline || '';
      mainCaption = parsed.mainCaption || parsed.caption || parsed.content || '';
      if (Array.isArray(parsed.keyBenefits)) keyBenefits = parsed.keyBenefits;
      if (parsed.cta) cta = parsed.cta;
      if (Array.isArray(parsed.hashtags)) hashtags = parsed.hashtags;

      if (Array.isArray(parsed.variations)) {
        for (const v of parsed.variations) {
          if (v.mainCaption || v.content) {
            const varFormatted = `${v.headline ? `${v.headline}\n\n` : ''}${v.mainCaption || v.content}\n\n👉 ${v.cta || validatedCta}`;
            variations.push(varFormatted.trim());
          }
        }
      }
      parsedSuccessfully = !!mainCaption;
    } catch {
      // 2. If standard JSON.parse fails (e.g. unescaped newlines), use regex extraction
      headline = this.extractField(cleanJson, 'headline') || '';
      mainCaption = this.extractField(cleanJson, 'mainCaption') || this.extractField(cleanJson, 'caption') || '';
      keyBenefits = this.extractArrayField(cleanJson, 'keyBenefits');
      const extractedCta = this.extractField(cleanJson, 'cta');
      if (extractedCta) cta = extractedCta;
      hashtags = this.extractArrayField(cleanJson, 'hashtags');

      if (mainCaption) {
        parsedSuccessfully = true;
      }
    }

    // 3. Fallback if no JSON structure at all
    if (!parsedSuccessfully) {
      logger.warn('AI output lacked structured JSON, extracting clean copy');
      let cleanText = cleanJson
        .replace(/^\s*\{[\s\S]*?"mainCaption"\s*:\s*"/, '')
        .replace(/"\s*,\s*"keyBenefits"[\s\S]*$/, '')
        .replace(/^[{}"]+/gm, '')
        .trim();

      if (!cleanText || cleanText.length < 20) {
        cleanText = cleanJson.replace(/[{}"\\]/g, '').trim();
      }

      headline = headline || `${params.topic} — Experience the Difference`;
      mainCaption = cleanText || `${params.topic} delivers exceptional quality, performance, and everyday reliability.`;
      if (keyBenefits.length === 0) {
        keyBenefits = ['Premium quality and performance', 'Designed for everyday comfort', 'Guaranteed satisfaction'];
      }
      if (hashtags.length === 0) {
        hashtags = [`#${params.topic.replace(/\s+/g, '')}`, '#QualityFirst', '#TrendingNow'];
      }
    }

    if (!headline) {
      headline = `${params.topic} — Built for Performance & Everyday Style`;
    }

    const structured: StructuredContent = {
      headline,
      mainCaption,
      keyBenefits,
      cta,
      hashtags,
    };

    // ALWAYS format through formatFullCopy so raw JSON is NEVER returned!
    const primaryFormatted = this.formatFullCopy(structured, params.platform);

    return {
      content: primaryFormatted,
      structured,
      variations,
    };
  }

  /**
   * Refines or transforms generated content (expand, simplify, change_tone, change_length).
   */
  async transformContent(
    content: string,
    action: 'expand' | 'simplify' | 'change_tone' | 'change_length',
    options: {
      targetTone?: string;
      targetLength?: 'short' | 'medium' | 'comprehensive';
      topic?: string;
      brandName?: string;
    } = {}
  ): Promise<string> {
    const brand = options.brandName || 'Brand';
    const topic = options.topic || 'the subject';

    let actionPrompt = '';
    if (action === 'expand') {
      actionPrompt = `You are a master brand copywriter. EXPAND the following marketing copy into a much more detailed, informative, and comprehensive piece.
Add richer context, clear subheadings, concrete real-world examples, deeper benefit explanations, and structured bullet points.
Ensure the language remains simple, natural, engaging, and faithful to ${brand}'s brand voice.
DO NOT use robotic boilerplate. Output the complete revised copy directly.`;
    } else if (action === 'simplify') {
      actionPrompt = `You are a master brand copywriter. SIMPLIFY the following marketing copy into clean, clear, and straightforward language that any reader can instantly understand.
Eliminate corporate fluff, complex jargon, and passive phrasing. Keep sentences punchy, energetic, and directly focused on customer value while preserving ${brand}'s tone.
Output the complete simplified copy directly.`;
    } else if (action === 'change_tone') {
      actionPrompt = `You are a master brand copywriter. REWRITE the following marketing copy to adopt a "${options.targetTone || 'Friendly'}" tone of voice.
Ensure the core value proposition and key facts about "${topic}" are preserved, but adjust the emotional resonance, vocabulary, and sentence cadence to embody the requested tone.
Output the complete rewritten copy directly.`;
    } else {
      actionPrompt = `You are a master brand copywriter. REWRITE the following marketing copy to fit a "${options.targetLength || 'medium'}" format.
Keep it highly engaging and aligned with ${brand}'s voice. Output the complete rewritten copy directly.`;
    }

    const completion = await langchainService.complete(
      actionPrompt,
      `Current Copy to Transform:\n"""\n${content}\n"""`,
      0.3
    );

    return completion.text.trim();
  }

  /**
   * General LLM prompt runner used by consistency checks and website extraction.
   * Groq is primary; Gemini is the LangChain fallback.
   */
  async completePrompt(systemPrompt: string, userPrompt: string, temperature = 0.3): Promise<string> {
    const completion = await langchainService.complete(systemPrompt, userPrompt, temperature);
    return completion.text;
  }
}

export const aiService = new AIService();
