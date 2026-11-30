import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Instagram, Linkedin, Mail, FileText, ShoppingBag, RefreshCw,
  Sparkles, Copy, CheckCircle, RotateCcw,
  Loader2, Twitter, Building2, ShieldCheck, Plus, Check,
  Globe, Megaphone, Wand2, Edit3, Eye, SlidersHorizontal, ArrowRight,
  Maximize2, Minimize2, CheckSquare, Sparkle, ChevronDown, Send, AlertCircle
} from 'lucide-react';
import { cn, getScoreColor } from '@/lib/utils';
import { apiPost, apiPatch, apiPut } from '@/lib/api';
import { useBrand } from '@/context/BrandContext';

const platforms = [
  { id: 'INSTAGRAM', label: 'Instagram', icon: Instagram, color: 'from-pink-500 to-orange-400' },
  { id: 'LINKEDIN', label: 'LinkedIn', icon: Linkedin, color: 'from-blue-600 to-blue-400' },
  { id: 'TWITTER', label: 'X / Twitter', icon: Twitter, color: 'from-gray-800 to-gray-600' },
  { id: 'EMAIL', label: 'Email', icon: Mail, color: 'from-green-500 to-emerald-400' },
  { id: 'BLOG', label: 'Blog Post', icon: FileText, color: 'from-purple-500 to-violet-400' },
  { id: 'ECOMMERCE', label: 'Product Copy', icon: ShoppingBag, color: 'from-yellow-500 to-amber-400' },
  { id: 'WEBSITE', label: 'Website / Landing', icon: Globe, color: 'from-indigo-500 to-blue-400' },
  { id: 'CAMPAIGN', label: 'Campaign Overview', icon: Megaphone, color: 'from-rose-500 to-pink-400' },
  { id: 'REWRITE', label: 'Rewrite Mode', icon: RefreshCw, color: 'from-teal-500 to-cyan-400' },
];

const tones = ['Professional', 'Friendly', 'Persuasive', 'Informative', 'Inspirational', 'Urgent'];

const LENGTH_OPTIONS = [
  { id: 'short', label: '⚡ Concise / Summary', desc: 'Punchy & brief' },
  { id: 'medium', label: '📄 Standard', desc: 'Balanced detail & flow' },
  { id: 'comprehensive', label: '📚 In-Depth & Detailed', desc: 'Full sections, examples & bullets' },
] as const;

const QUICK_CTAS = [
  'Shop Now',
  'Learn More',
  'Get Started',
  'Book a Demo',
  'Explore Collection',
  'Claim Offer',
  'Start Free Trial',
  'Find Your Fit',
];

function renderBoldText(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

function parseIfJson(raw: string, platform?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && (trimmed.includes('"headline"') || trimmed.includes('"mainCaption"'))) {
    try {
      const clean = trimmed.replace(/```json/g, '').replace(/```/g, '').trim();
      let parsed: any = null;
      try {
        parsed = JSON.parse(clean);
      } catch {
        const headlineMatch = clean.match(/"headline"\s*:\s*"((?:[^"\\]|\\.)*)"/);
        const captionMatch = clean.match(/"mainCaption"\s*:\s*"((?:[^"\\]|\\.)*)"/);
        const ctaMatch = clean.match(/"cta"\s*:\s*"((?:[^"\\]|\\.)*)"/);
        const benefitsMatch = clean.match(/"keyBenefits"\s*:\s*\[([\s\S]*?)\]/);
        const hashtagsMatch = clean.match(/"hashtags"\s*:\s*\[([\s\S]*?)\]/);

        const benefits = benefitsMatch ? (benefitsMatch[1].match(/"((?:[^"\\]|\\.)*)"/g) || []).map((b: string) => b.replace(/"/g, '')) : [];
        const hashtags = hashtagsMatch ? (hashtagsMatch[1].match(/"((?:[^"\\]|\\.)*)"/g) || []).map((h: string) => h.replace(/"/g, '')) : [];

        parsed = {
          headline: headlineMatch ? headlineMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"') : '',
          mainCaption: captionMatch ? captionMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"') : '',
          keyBenefits: benefits,
          cta: ctaMatch ? ctaMatch[1] : 'Learn More',
          hashtags,
        };
      }

      if (parsed) {
        const { headline, mainCaption, keyBenefits, cta, hashtags } = parsed;
        const p = (platform || '').toUpperCase();
        const tagList = Array.isArray(hashtags) ? hashtags.join(' ') : '';
        const bullets = Array.isArray(keyBenefits) ? keyBenefits : [];

        if (p === 'LINKEDIN') {
          return `${headline}\n\n${mainCaption}\n\nHere are the key takeaways:\n${bullets.map((b: string) => `📌 ${b}`).join('\n')}\n\n💬 What's your perspective on this? How does your team approach it? Drop your thoughts below! 👇\n\n👉 ${cta}\n\n${tagList}`.trim();
        }
        if (p === 'INSTAGRAM') {
          return `✨ ${headline} ✨\n\n${mainCaption}\n\nHere's why you'll love it:\n${bullets.map((b: string) => `✨ ${b}`).join('\n')}\n\n👇 What do you think? Drop a comment below!\n📲 Tap the link in our bio to shop / explore: ${cta}\n\n.\n.\n.\n${tagList}`.trim();
        }
        if (p === 'EMAIL') {
          return `Subject: ${headline}\n\nHi there,\n\n${mainCaption}\n\nKey Highlights:\n${bullets.map((b: string) => `✔ ${b}`).join('\n')}\n\n👉 [ ${cta} ]\n\nBest regards,\nThe Team`.trim();
        }
        if (p === 'ECOMMERCE' || p === 'PRODUCT') {
          return `${headline}\n\n${mainCaption}\n\n### ✨ Key Product Highlights:\n${bullets.map((b: string) => `• ${b}`).join('\n')}\n\n🛍️ ${cta}`.trim();
        }
        return `${headline}\n\n${mainCaption}\n\n${bullets.map((b: string) => `• ${b}`).join('\n')}\n\n👉 ${cta}\n\n${tagList}`.trim();
      }
    } catch (e) {
      console.warn('Fallback JSON unwrap error:', e);
    }
  }
  return raw;
}

function FormattedCopyView({ content, platform, brandName }: { content: string; platform?: string; brandName?: string }) {
  if (!content) return null;
  const cleanedContent = parseIfJson(content, platform);
  const lines = cleanedContent.split('\n');
  const p = (platform || '').toUpperCase();
  const brand = brandName || 'Brand';

  return (
    <div className="space-y-3 font-sans leading-relaxed text-sm text-foreground">
      {/* Platform Mockup Header */}
      {p === 'LINKEDIN' && (
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-border/60 bg-blue-500/5 -mx-4 -mt-4 p-4 rounded-t-xl border-x border-t">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-xs shadow-xs">
              {brand.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-xs text-foreground">{brand}</span>
                <span className="text-[10px] text-muted-foreground font-medium">• Following</span>
              </div>
              <p className="text-[10px] text-muted-foreground">Official Brand Post • 2h • 🌐</p>
            </div>
          </div>
          <span className="text-[10px] font-semibold text-blue-500 px-2 py-0.5 rounded border border-blue-500/30 bg-blue-500/10">
            LinkedIn Feed Format
          </span>
        </div>
      )}

      {p === 'INSTAGRAM' && (
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-border/60 bg-gradient-to-r from-pink-500/5 via-purple-500/5 to-orange-500/5 -mx-4 -mt-4 p-4 rounded-t-xl border-x border-t">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full p-[1.5px] bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600">
              <div className="w-full h-full rounded-full bg-card flex items-center justify-center font-bold text-xs text-foreground">
                {brand.charAt(0)}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-xs text-foreground">{brand.toLowerCase().replace(/\s+/g, '_')}</span>
                <span className="text-brand-500 text-[10px]">✔</span>
              </div>
              <p className="text-[10px] text-muted-foreground">Original Caption</p>
            </div>
          </div>
          <span className="text-[10px] font-semibold text-pink-500 px-2 py-0.5 rounded border border-pink-500/30 bg-pink-500/10">
            Instagram Caption Format
          </span>
        </div>
      )}

      {/* Body Content */}
      <div className="space-y-2.5">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            return <div key={idx} className="h-1.5" />;
          }
          // H1 Heading
          if (trimmed.startsWith('# ')) {
            return (
              <h2 key={idx} className="text-lg font-bold text-foreground mt-3 pb-1.5 border-b border-border flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-brand-500 shrink-0" />
                {trimmed.replace(/^#\s+/, '')}
              </h2>
            );
          }
          // H2 / H3 Heading
          if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
            return (
              <h3 key={idx} className="text-sm sm:text-base font-semibold text-brand-400 mt-2.5 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-400 shrink-0" />
                {trimmed.replace(/^###?\s+/, '')}
              </h3>
            );
          }
          // Bullet list item
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ') || trimmed.startsWith('📌 ') || trimmed.startsWith('👉 ') || trimmed.startsWith('✨ ') || trimmed.startsWith('🤍 ') || trimmed.startsWith('✔ ')) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-1.5 my-1 text-xs sm:text-sm">
                <span className="text-brand-400 font-bold shrink-0 mt-0.5">
                  {trimmed.slice(0, 2).trim() || '•'}
                </span>
                <span className="text-foreground/90">{renderBoldText(trimmed.replace(/^[-*•📌👉✨🤍✔]\s*/, ''))}</span>
              </div>
            );
          }
          // Numbered list item
          const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
          if (numMatch) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-1.5 my-1 text-xs sm:text-sm">
                <span className="text-brand-500 font-semibold shrink-0 text-xs mt-0.5">{numMatch[1]}.</span>
                <span className="text-foreground/90">{renderBoldText(numMatch[2])}</span>
              </div>
            );
          }
          // Hashtag line
          if (trimmed.startsWith('#') || trimmed.includes('#')) {
            const words = trimmed.split(/\s+/);
            const isHashtagLine = words.every((w) => w.startsWith('#') || w === '.' || w === '•');
            if (isHashtagLine) {
              return (
                <div key={idx} className="flex flex-wrap gap-1.5 pt-2">
                  {words.map((tag, tIdx) => (
                    tag.startsWith('#') ? (
                      <span key={tIdx} className="text-xs font-medium text-blue-500 hover:underline cursor-pointer">
                        {tag}
                      </span>
                    ) : null
                  ))}
                </div>
              );
            }
          }
          // Standard paragraph
          return (
            <p key={idx} className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
              {renderBoldText(trimmed)}
            </p>
          );
        })}
      </div>

      {/* Platform Mockup Footer */}
      {p === 'LINKEDIN' && (
        <div className="pt-3 mt-3 border-t border-border/60 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground px-1">
            <span>👍 💡 ❤️ 148 reactions</span>
            <span>24 comments • 6 reposts</span>
          </div>
          <div className="grid grid-cols-4 gap-1 pt-1.5 border-t border-border/40 text-center text-xs text-muted-foreground font-medium">
            <span className="py-1 hover:bg-muted/40 rounded transition-colors">👍 Like</span>
            <span className="py-1 hover:bg-muted/40 rounded transition-colors">💬 Comment</span>
            <span className="py-1 hover:bg-muted/40 rounded transition-colors">🔁 Repost</span>
            <span className="py-1 hover:bg-muted/40 rounded transition-colors">📤 Send</span>
          </div>
        </div>
      )}

      {p === 'INSTAGRAM' && (
        <div className="pt-3 mt-3 border-t border-border/60 space-y-1.5 px-1">
          <div className="flex items-center justify-between text-sm text-foreground">
            <div className="flex items-center gap-3">
              <span>❤️</span>
              <span>💬</span>
              <span>↗️</span>
            </div>
            <span>🔖</span>
          </div>
          <p className="text-[11px] font-semibold text-foreground">Liked by 1,248 others</p>
        </div>
      )}
    </div>
  );
}

interface StudioSavedState {
  topic?: string;
  productDescription?: string;
  campaign?: string;
  audience?: string;
  keywords?: string;
  cta?: string;
  selectedPlatform?: string;
  selectedTone?: string;
  contentLength?: 'short' | 'medium' | 'comprehensive';
  generated?: string;
  structured?: any;
  variations?: string[];
  activeTab?: 'primary' | 'var1' | 'var2';
  viewMode?: 'formatted' | 'structured' | 'edit';
  contentId?: string | null;
  score?: number | null;
  submissionStatus?: 'idle' | 'submitting' | 'submitted' | 'error';
  submissionMessage?: string | null;
  mode?: 'write' | 'rewrite';
  sourceText?: string;
  brandId?: string;
  updatedAt?: number;
}

const getSavedStudioState = (brandId?: string): StudioSavedState | null => {
  try {
    if (brandId) {
      const raw = localStorage.getItem(`brandvoice_studio_state_${brandId}`);
      if (raw) return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Could not read saved studio state:', e);
  }
  return null;
};

export function ContentStudioPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { brands, activeBrand, switchBrand } = useBrand();

  const [fromConsistencyImprovement, setFromConsistencyImprovement] = useState(false);

  const [userRole, setUserRole] = useState<'ADMIN' | 'WRITER'>(() => {
    return (localStorage.getItem('brandvoice-role') as 'ADMIN' | 'WRITER') || 'ADMIN';
  });

  useEffect(() => {
    const handleRole = (e: any) => {
      setUserRole(e.detail?.role || (localStorage.getItem('brandvoice-role') as 'ADMIN' | 'WRITER') || 'ADMIN');
    };
    window.addEventListener('role-change', handleRole);
    return () => window.removeEventListener('role-change', handleRole);
  }, []);

  // ── Persistent Initial State strictly Scoped to Active Brand ─────────────────────
  const initialBrandId = activeBrand?.id || localStorage.getItem('brandvoice_active_brand_id') || undefined;
  const savedState = getSavedStudioState(initialBrandId);

  const [selectedPlatform, setSelectedPlatform] = useState(savedState?.selectedPlatform || 'INSTAGRAM');
  const [selectedTone, setSelectedTone] = useState(savedState?.selectedTone || 'Professional');
  const [contentLength, setContentLength] = useState<'short' | 'medium' | 'comprehensive'>(savedState?.contentLength || 'comprehensive');
  const [topic, setTopic] = useState(savedState?.topic || '');
  const [productDescription, setProductDescription] = useState(savedState?.productDescription || '');
  const [campaign, setCampaign] = useState(savedState?.campaign || '');
  const [audience, setAudience] = useState(savedState?.audience || activeBrand?.targetAudience || '');
  const [keywords, setKeywords] = useState(() => {
    if (savedState?.keywords) return savedState.keywords;
    const pref = activeBrand?.guidelines?.[0]?.preferredVocabulary;
    return Array.isArray(pref) && pref.length > 0 ? pref.slice(0, 4).join(', ') : '';
  });
  const [cta, setCta] = useState(savedState?.cta || '');

  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(savedState?.generated || '');
  const [structured, setStructured] = useState<any>(savedState?.structured || null);
  const [variations, setVariations] = useState<string[]>(savedState?.variations || []);
  const [activeTab, setActiveTab] = useState<'primary' | 'var1' | 'var2'>(savedState?.activeTab || 'primary');
  const [viewMode, setViewMode] = useState<'formatted' | 'structured' | 'edit'>(savedState?.viewMode || 'formatted');
  const [contentId, setContentId] = useState<string | null>(savedState?.contentId || null);
  const [score, setScore] = useState<number | null>(savedState?.score || null);
  const [copied, setCopied] = useState(false);
  const [approved, setApproved] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Writer Mode submission state (Preserved across sections)
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'submitting' | 'submitted' | 'error'>(savedState?.submissionStatus || 'idle');
  const [submissionMessage, setSubmissionMessage] = useState<string | null>(savedState?.submissionMessage || null);

  // Transformation states
  const [transforming, setTransforming] = useState<string | null>(null);
  const [autoImproving, setAutoImproving] = useState(false);
  const [transformNotice, setTransformNotice] = useState<string | null>(null);
  const [showToneDropdown, setShowToneDropdown] = useState(false);
  const [showLengthDropdown, setShowLengthDropdown] = useState(false);

  // PRD Modes & Memory Feedback
  const [mode, setMode] = useState<'write' | 'rewrite'>(savedState?.mode || 'write');
  const [sourceText, setSourceText] = useState(savedState?.sourceText || '');
  const [feedbackText, setFeedbackText] = useState('');
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showInspector, setShowInspector] = useState(false);

  // ── 1. Brand Switch & Clean Reset Handler ──────────────────────────────────────
  // When switching brands, cleanly reset the Content Studio so the new brand NEVER shows
  // details, topics, or generated content from the previous brand.
  const currentBrandIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeBrand?.id) return;

    if (currentBrandIdRef.current === null) {
      currentBrandIdRef.current = activeBrand.id;
      return;
    }

    if (currentBrandIdRef.current !== activeBrand.id) {
      currentBrandIdRef.current = activeBrand.id;

      // Cleanly reset ALL content details when switching to another brand!
      // Old brand details will NEVER show up in the new brand's editor!
      setTopic('');
      setProductDescription('');
      setCampaign('');
      setCta('');
      setGenerated('');
      setStructured(null);
      setVariations([]);
      setContentId(null);
      setScore(null);
      setSubmissionStatus('idle');
      setSubmissionMessage(null);
      setMode('write');
      setSourceText('');
      setErrorMsg(null);
      setTransformNotice(null);
      setActiveTab('primary');
      setViewMode('formatted');

      // Populate new brand's target audience & signature vocabulary
      setAudience(activeBrand.targetAudience || '');
      const preferred = activeBrand.guidelines?.[0]?.preferredVocabulary;
      setKeywords(Array.isArray(preferred) && preferred.length > 0 ? preferred.slice(0, 4).join(', ') : '');

      // Remove global drafts in localStorage so old brand text never bleeds
      localStorage.removeItem('brandvoice_active_draft');
      localStorage.removeItem('brandvoice_studio_persistent_state');
      localStorage.removeItem(`brandvoice_studio_state_${activeBrand.id}`);
    }
  }, [activeBrand?.id]);

  // ── 2. Auto-Persist Content Studio State strictly per Brand ────────────────────
  useEffect(() => {
    // Only persist if we are firmly on activeBrand and NOT in the middle of a brand switch
    if (!activeBrand?.id || activeBrand.id !== currentBrandIdRef.current) return;

    if (topic || generated || sourceText || productDescription) {
      const stateToSave: StudioSavedState = {
        topic,
        productDescription,
        campaign,
        audience,
        keywords,
        cta,
        selectedPlatform,
        selectedTone,
        contentLength,
        generated,
        structured,
        variations,
        activeTab,
        viewMode,
        contentId,
        score,
        submissionStatus,
        submissionMessage,
        mode,
        sourceText,
        brandId: activeBrand.id,
        updatedAt: Date.now(),
      };
      localStorage.setItem(`brandvoice_studio_state_${activeBrand.id}`, JSON.stringify(stateToSave));
      localStorage.setItem(
        'brandvoice_active_draft',
        JSON.stringify({
          contentId,
          content: activeTab === 'primary' ? generated : variations[activeTab === 'var1' ? 0 : 1] || generated,
          platform: selectedPlatform,
          brandId: activeBrand.id,
          topic,
          score,
          submissionStatus,
          updatedAt: Date.now(),
        })
      );
    }
  }, [
    topic, productDescription, campaign, audience, keywords, cta,
    selectedPlatform, selectedTone, contentLength, generated, structured,
    variations, activeTab, viewMode, contentId, score, submissionStatus,
    submissionMessage, mode, sourceText
  ]);

  // Synchronize state with Consistency Checker (both via broadcast event and window focus)
  useEffect(() => {
    const handleSync = (e: any) => {
      const { content: syncedContent, contentId: syncedId, score: syncedScore, fromImprovement } = e.detail || {};
      if (syncedContent) {
        handleUpdateCurrentContent(syncedContent);
        if (syncedId) setContentId(syncedId);
        if (syncedScore) setScore(syncedScore);
        setSubmissionStatus('idle'); // Allow writer to review and submit the improved copy
        setSubmissionMessage(null);
        if (fromImprovement) {
          setFromConsistencyImprovement(true);
          setTransformNotice(
            `✨ Consistency improved version loaded (${syncedScore ? syncedScore + '%' : 'high score'})! Ready to submit to Admin.`
          );
        } else {
          setTransformNotice('✨ Replaced with Consistency Checker improved version & saved!');
          setTimeout(() => setTransformNotice(null), 5000);
        }
      }
    };
    window.addEventListener('brandvoice-content-synced', handleSync);
    return () => window.removeEventListener('brandvoice-content-synced', handleSync);
  }, []);

  // Detect return from Consistency Checker via query parameter or stored improvement
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const isFromImprove = params.get('fromImprove') === 'true';

    let draft: any = null;
    try {
      const raw = localStorage.getItem('brandvoice_active_draft');
      if (raw) draft = JSON.parse(raw);
    } catch (e) {}

    if (isFromImprove || draft?.fromImprovement) {
      if (draft && (!draft.brandId || !activeBrand || draft.brandId === activeBrand.id)) {
        const improvedText = draft.content || draft.generated;
        if (improvedText) {
          handleUpdateCurrentContent(improvedText);
          if (draft.score) setScore(draft.score);
          if (draft.contentId) setContentId(draft.contentId);
          setSubmissionStatus('idle');
          setFromConsistencyImprovement(true);
          setTransformNotice(
            `✨ Consistency improved version loaded (${draft.score ? draft.score + '%' : 'high score'})! Ready to submit to Admin.`
          );
        }
      }
    }
  }, [location.search, activeBrand?.id]);

  // Clear / Start New Draft
  const handleNewDraft = () => {
    if (generated && !confirm('Start a new draft? This will clear the current draft in the editor.')) {
      return;
    }
    setGenerated('');
    setStructured(null);
    setVariations([]);
    setContentId(null);
    setScore(null);
    setTopic('');
    setProductDescription('');
    setCampaign('');
    const preferred = activeBrand?.guidelines?.[0]?.preferredVocabulary;
    setKeywords(Array.isArray(preferred) && preferred.length > 0 ? preferred.slice(0, 4).join(', ') : '');
    setAudience(activeBrand?.targetAudience || '');
    setCta('');
    setSubmissionStatus('idle');
    setSubmissionMessage(null);
    if (activeBrand?.id) {
      localStorage.removeItem(`brandvoice_studio_state_${activeBrand.id}`);
    }
    localStorage.removeItem('brandvoice_studio_persistent_state');
    localStorage.removeItem('brandvoice_active_draft');
    setTransformNotice('Started new draft.');
    setTimeout(() => setTransformNotice(null), 3000);
  };

  // Start Next Post after submission (preserves previously submitted post in review)
  const handleStartNextPost = () => {
    setContentId(null);
    setTopic('');
    setProductDescription('');
    setCampaign('');
    setCta('');
    setGenerated('');
    setStructured(null);
    setVariations([]);
    setScore(null);
    setSubmissionStatus('idle');
    setSubmissionMessage(null);
    setMode('write');
    setSourceText('');
    setActiveTab('primary');
    setViewMode('formatted');
    if (activeBrand?.id) {
      localStorage.removeItem(`brandvoice_studio_state_${activeBrand.id}`);
    }
    localStorage.removeItem('brandvoice_active_draft');
    setTransformNotice('✨ Ready for your next post! Previous post is safely preserved in Admin Review.');
    setTimeout(() => setTransformNotice(null), 5000);
  };

  const handleGenerate = async () => {
    if (!topic.trim()) {
      setErrorMsg('Please specify a Product, Service, or Subject to generate content.');
      return;
    }

    // Decouple contentId if previous post was submitted so new generation creates a brand-new post
    if (submissionStatus === 'submitted') {
      setContentId(null);
    }

    setGenerating(true);
    setErrorMsg(null);
    setApproved(false);
    setTransformNotice(null);
    setSubmissionStatus('idle');
    setSubmissionMessage(null);

    try {
      const res: any = await apiPost('/content/generate', {
        brandId: activeBrand?.id || undefined,
        platform: selectedPlatform,
        tone: selectedTone,
        contentLength,
        topic: topic.trim(),
        productDescription: productDescription.trim() || undefined,
        campaign: campaign.trim() || undefined,
        audience: audience.trim() || undefined,
        keywords: keywords.trim() || undefined,
        cta: cta.trim() || undefined,
        instructions: mode === 'rewrite' && sourceText.trim()
          ? `Rewrite Mode: Rewrite the following original source copy into our brand voice while preserving the core facts:\n\n${sourceText.trim()}`
          : undefined,
      });

      const cleanContent = parseIfJson(res.content, selectedPlatform);
      setGenerated(cleanContent);
      setStructured({
        headline: res.headline || '',
        mainCaption: res.mainCaption || '',
        keyBenefits: Array.isArray(res.keyBenefits) ? res.keyBenefits : [],
        cta: res.cta || cta || 'Learn More',
        hashtags: Array.isArray(res.hashtags) ? res.hashtags : [],
      });
      setVariations(res.variations || []);
      setScore(res.consistencyScore || 90);
      setContentId(res.id);

      // Save active draft to localStorage for Consistency Checker synchronization
      localStorage.setItem(
        'brandvoice_active_draft',
        JSON.stringify({
          contentId: res.id,
          content: cleanContent,
          platform: selectedPlatform,
          brandId: activeBrand?.id,
          topic: topic.trim(),
          updatedAt: Date.now(),
        })
      );

      // Do NOT auto-submit: Writer must be able to review and edit before clicking "Submit to Admin"
      setActiveTab('primary');
      setViewMode('formatted');
    } catch (err: any) {
      console.error('Generation failed:', err);
      setErrorMsg(err.message || 'Generation failed. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const rawDisplayContent =
    activeTab === 'primary' ? generated : variations[activeTab === 'var1' ? 0 : 1] || generated;
  const currentDisplayContent = parseIfJson(rawDisplayContent, selectedPlatform);

  const handleUpdateCurrentContent = (newText: string) => {
    if (activeTab === 'primary') {
      setGenerated(newText);
    } else if (activeTab === 'var1') {
      setVariations((prev) => [newText, prev[1] || '']);
    } else {
      setVariations((prev) => [prev[0] || '', newText]);
    }

    // CRITICAL OVERWRITE PREVENTION:
    // If the active content was already submitted to Admin, editing it must decouple contentId
    // so the submitted post in PostgreSQL is NEVER overwritten. The new edits become a new draft!
    let effectiveContentId = contentId;
    if (submissionStatus === 'submitted') {
      effectiveContentId = null;
      setContentId(null);
      setSubmissionStatus('idle');
      setSubmissionMessage(null);
      setTransformNotice('Previous submission preserved in review. Edits will be saved as a new draft.');
      setTimeout(() => setTransformNotice(null), 5000);
    }

    // Update active draft in localStorage
    localStorage.setItem(
      'brandvoice_active_draft',
      JSON.stringify({
        contentId: effectiveContentId,
        content: newText,
        platform: selectedPlatform,
        brandId: activeBrand?.id,
        topic: topic.trim(),
        updatedAt: Date.now(),
      })
    );
  };

  // Manual Submission to Admin (Writer Mode)
  const handleSubmitToAdmin = async () => {
    if (!currentDisplayContent.trim()) {
      setSubmissionMessage('No content available to submit.');
      setSubmissionStatus('error');
      return;
    }

    setSubmissionStatus('submitting');
    setSubmissionMessage(null);

    try {
      let targetContentId = contentId;
      if (targetContentId) {
        // 1. First save any manual edits made by the writer to the backend database
        await apiPut(`/content/${targetContentId}`, {
          content: currentDisplayContent,
          title: topic.trim() || undefined,
        });

        // 2. Update status to IN_REVIEW for Admin editorial review
        await apiPatch(`/content/${targetContentId}/status`, { status: 'IN_REVIEW' });
      } else {
        // 3. If contentId is null (e.g. written/pasted directly or decoupled after previous submission),
        // create a brand-new content record directly with IN_REVIEW status!
        const created: any = await apiPost('/content', {
          brandId: activeBrand?.id,
          platform: selectedPlatform,
          topic: topic.trim() || undefined,
          content: currentDisplayContent,
          status: 'IN_REVIEW',
          consistencyScore: score || 85,
        });
        targetContentId = created?.id || created?.data?.id;
        if (targetContentId) {
          setContentId(targetContentId);
        }
      }

      setSubmissionStatus('submitted');
      setSubmissionMessage('Content successfully submitted to Admin for review!');
      setFromConsistencyImprovement(false);

      // Update localStorage active draft
      if (targetContentId) {
        localStorage.setItem(
          'brandvoice_active_draft',
          JSON.stringify({
            contentId: targetContentId,
            content: currentDisplayContent,
            platform: selectedPlatform,
            brandId: activeBrand?.id,
            topic: topic.trim(),
            status: 'IN_REVIEW',
            updatedAt: Date.now(),
          })
        );
      }
    } catch (err: any) {
      console.error('Submission to Admin failed:', err);
      setSubmissionStatus('error');
      setSubmissionMessage(err.message || 'Failed to submit content to Admin');
    }
  };

  // Open active content in Consistency Checker
  const handleOpenInConsistencyChecker = () => {
    if (currentDisplayContent) {
      localStorage.setItem(
        'brandvoice_active_draft',
        JSON.stringify({
          contentId,
          content: currentDisplayContent,
          platform: selectedPlatform,
          brandId: activeBrand?.id,
          topic: topic.trim(),
          updatedAt: Date.now(),
        })
      );
    }
    navigate('/consistency');
  };

  const handleTransform = async (
    action: 'expand' | 'simplify' | 'change_tone' | 'change_length',
    options?: { targetTone?: string; targetLength?: string }
  ) => {
    if (!currentDisplayContent.trim()) return;
    setTransforming(action);
    setErrorMsg(null);
    setShowToneDropdown(false);
    setShowLengthDropdown(false);

    try {
      const res: any = await apiPost('/content/transform', {
        content: currentDisplayContent,
        action,
        targetTone: options?.targetTone || selectedTone,
        targetLength: options?.targetLength || contentLength,
        brandId: activeBrand?.id,
        topic: topic.trim() || undefined,
      });

      if (res?.content) {
        handleUpdateCurrentContent(res.content);

        const notices: Record<string, string> = {
          expand: 'Content expanded with in-depth sections and real examples!',
          simplify: 'Content simplified into clean, natural language!',
          change_tone: `Adapted tone to ${options?.targetTone || selectedTone}!`,
          change_length: `Adjusted content length to ${options?.targetLength || contentLength}!`,
        };
        setTransformNotice(notices[action] || 'Content updated successfully!');
        setTimeout(() => setTransformNotice(null), 4000);
      }
    } catch (err: any) {
      console.error('Transform failed:', err);
      setErrorMsg(err.message || 'Transform action failed. Please try again.');
    } finally {
      setTransforming(null);
    }
  };

  // Auto-Improve Voice (Conditional auto-replace if consistency score improves)
  const handleAutoImproveVoice = async () => {
    if (!currentDisplayContent.trim()) return;
    setAutoImproving(true);
    setErrorMsg(null);
    setTransformNotice(null);

    try {
      // 1. Audit current baseline
      const currentReport: any = await apiPost('/consistency/check', {
        content: currentDisplayContent,
        brandId: activeBrand?.id,
        platform: selectedPlatform,
      });
      const currentScore = currentReport?.overallScore || score || 80;

      // 2. Generate candidate revision
      const res: any = await apiPost('/consistency/improve', {
        content: currentDisplayContent,
        report: currentReport,
        brandId: activeBrand?.id,
      });

      const candidateContent = res?.improvedContent;
      if (!candidateContent) throw new Error('No improved content returned.');

      // 3. Audit candidate to check its score
      const newReport: any = await apiPost('/consistency/check', {
        content: candidateContent,
        brandId: activeBrand?.id,
        platform: selectedPlatform,
      });
      const newScore = newReport?.overallScore || 0;

      // 4. Conditional replacement: Only replace if score improves!
      if (newScore > currentScore) {
        handleUpdateCurrentContent(candidateContent);
        setScore(newScore);
        if (contentId) {
          await apiPut(`/content/${contentId}`, { content: candidateContent });
        }
        setTransformNotice(`✨ Consistency improved from ${currentScore}% to ${newScore}%! Automatically replaced & saved.`);
        setTimeout(() => setTransformNotice(null), 5000);
      } else {
        setTransformNotice(`Score already optimal (${currentScore}% vs ${newScore}%). Original content kept unchanged.`);
        setTimeout(() => setTransformNotice(null), 5000);
      }
    } catch (err: any) {
      console.error('Auto improve failed:', err);
      setErrorMsg(err.message || 'Auto-improve failed.');
    } finally {
      setAutoImproving(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(currentDisplayContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApprove = async () => {
    if (!contentId) return;
    try {
      await apiPatch(`/content/${contentId}/status`, { status: 'APPROVED' });
      setApproved(true);
      setTimeout(() => setApproved(false), 3000);
    } catch (err: any) {
      console.error('Failed to approve:', err);
    }
  };

  const handleReject = async () => {
    if (!contentId || !feedbackText.trim()) return;
    try {
      await apiPatch(`/content/${contentId}/status`, {
        status: 'REJECTED',
        reason: feedbackText.trim(),
      });
      setRejected(true);
      setShowFeedbackModal(false);
      setFeedbackText('');
      setTimeout(() => setRejected(false), 3000);
    } catch (err: any) {
      console.error('Failed to reject with feedback:', err);
    }
  };

  return (
    <div className="p-6 h-full flex flex-col max-w-screen-xl mx-auto space-y-6">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">AI Content Studio</h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              Generate authentic, on-brand marketing copy for any product, service, or campaign.
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              {userRole === 'WRITER' ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                  <span>✍️</span> Writer Mode: Edit copy and click "Submit to Admin" for review
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-500/15 text-brand-500 border border-brand-500/30">
                  <span>👑</span> Admin Mode: Full editorial review & brand memory approval authority
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  const newRole = userRole === 'WRITER' ? 'ADMIN' : 'WRITER';
                  setUserRole(newRole);
                  localStorage.setItem('brandvoice-role', newRole);
                  window.dispatchEvent(new CustomEvent('role-change', { detail: { role: newRole } }));
                }}
                className="text-[10px] text-muted-foreground hover:text-foreground underline transition-colors cursor-pointer ml-1"
                title="Toggle between Writer and Admin mode to test the submission and approval workflows"
              >
                (Switch to {userRole === 'WRITER' ? 'Admin' : 'Writer'} Mode)
              </button>
            </div>
          </div>

          {/* Dynamic Active Brand Selector */}
          {brands.length > 0 && (
            <div className="flex items-center gap-2.5 bg-card border border-border px-3.5 py-2 rounded-xl shadow-sm">
              <div className="w-6 h-6 rounded-lg bg-brand-500 text-white font-bold text-xs flex items-center justify-center shrink-0">
                {(activeBrand?.name || 'B').charAt(0).toUpperCase()}
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                  Active Brand
                </span>
                <select
                  value={activeBrand?.id || ''}
                  onChange={(e) => switchBrand(e.target.value)}
                  className="bg-transparent text-xs font-bold text-foreground focus:outline-none cursor-pointer pr-4"
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.id} className="bg-card text-foreground">
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* ── Studio Grid ─────────────────────────────────────────────────────── */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-2 gap-6 min-h-0">
        {/* ── Left Column: Inputs & Controls ─────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card border border-border rounded-xl p-5 space-y-4 overflow-y-auto shadow-sm"
        >
          {/* Mode Switcher: Write vs Rewrite */}
          <div className="flex items-center gap-2 bg-muted/40 p-1 rounded-xl border border-border">
            <button
              type="button"
              onClick={() => setMode('write')}
              className={cn(
                'flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all',
                mode === 'write' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              ✍️ Write New Content
            </button>
            <button
              type="button"
              onClick={() => setMode('rewrite')}
              className={cn(
                'flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all',
                mode === 'rewrite' ? 'bg-brand-500 text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              🔄 Rewrite into Brand Voice
            </button>
          </div>

          {/* Destination Platform */}
          <div>
            <label className="text-xs font-semibold text-foreground uppercase tracking-wide mb-2 block">
              Destination Platform & Format
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {platforms.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlatform(p.id)}
                  className={cn(
                    'flex flex-col items-center gap-1 p-2 rounded-lg border text-xs font-medium transition-all',
                    selectedPlatform === p.id
                      ? 'border-brand-500 bg-brand-500/10 text-brand-500 shadow-sm'
                      : 'border-border bg-background text-muted-foreground hover:border-brand-500/40 hover:text-foreground'
                  )}
                >
                  <p.icon className="w-4 h-4" />
                  <span className="truncate w-full text-center text-[10px]">{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Content Depth & Length Selector */}
          <div>
            <label className="text-xs font-semibold text-foreground uppercase tracking-wide mb-1.5 block">
              Content Depth & Length
            </label>
            <div className="grid grid-cols-3 gap-2">
              {LENGTH_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setContentLength(opt.id)}
                  className={cn(
                    'p-2.5 rounded-xl border text-left transition-all',
                    contentLength === opt.id
                      ? 'border-brand-500 bg-brand-500/10 text-brand-500 shadow-sm'
                      : 'border-border bg-background text-muted-foreground hover:border-brand-500/40 hover:text-foreground'
                  )}
                >
                  <div className="text-xs font-bold truncate">{opt.label}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Product / Service Name (PRIMARY) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-foreground uppercase tracking-wide">
                Product, Service or Topic <span className="text-brand-500">* (Required)</span>
              </label>
              <span className="text-[10px] text-muted-foreground">What are you marketing?</span>
            </div>
            <input
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                if (submissionStatus === 'submitted') {
                  setContentId(null);
                  setSubmissionStatus('idle');
                  setSubmissionMessage(null);
                }
              }}
              placeholder="e.g. Ergonomic Standing Desk, Cloud AI Analytics Platform, Artisan Coffee..."
              className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 transition-colors"
            />
          </div>

          {/* Source Text for Rewrite Mode */}
          {mode === 'rewrite' && (
            <div className="p-3.5 rounded-xl bg-brand-500/5 border border-brand-500/20 space-y-1.5">
              <label className="text-xs font-bold text-brand-400 uppercase tracking-wide block">
                Original Text to Rewrite <span className="text-brand-500">*</span>
              </label>
              <textarea
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                rows={4}
                placeholder="Paste the draft, email, or blog snippet you want rewritten into the brand voice..."
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
              />
              <p className="text-[10px] text-muted-foreground">
                The engine will preserve your core factual points while infusing the tone, cadence, and vocabulary of {activeBrand?.name || 'the brand'}.
              </p>
            </div>
          )}

          {/* Product Details & Unique Value Proposition */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">
              Product Details & Value Proposition (Optional)
            </label>
            <textarea
              rows={2}
              value={productDescription}
              onChange={(e) => setProductDescription(e.target.value)}
              placeholder="e.g. Crafted from solid bamboo with dual motors. Adjusts smoothly in 3 seconds with memory presets."
              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none transition-colors"
            />
          </div>

          {/* Campaign Objective & Target Audience */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">
                Campaign / Theme
              </label>
              <input
                type="text"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                placeholder="e.g. Summer Launch, Early Access"
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">
                Target Audience
              </label>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="e.g. Remote professionals, founders"
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          {/* Tone Spectrum */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
              Tone of Voice
            </label>
            <div className="flex flex-wrap gap-1.5">
              {tones.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTone(t)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium border transition-colors',
                    selectedTone === t
                      ? 'bg-brand-500 border-brand-500 text-white shadow-sm'
                      : 'border-border bg-background text-muted-foreground hover:border-brand-500/40 hover:text-foreground'
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Key Selling Points & Keywords */}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">
              Key Selling Points & Keywords
            </label>
            <input
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="e.g. ergonomic, sustainable, dual-motor, quiet"
              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {/* Context-Aware Call to Action */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Call to Action
              </label>
              <span className="text-[10px] text-muted-foreground">Select or type custom</span>
            </div>
            <input
              type="text"
              value={cta}
              onChange={(e) => setCta(e.target.value)}
              placeholder="e.g. Shop Now, Order Today, Book a Free Demo"
              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 mb-2"
            />
            {/* Quick-select pills */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_CTAS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCta(c)}
                  className={cn(
                    'text-[10px] px-2.5 py-0.5 rounded-md border transition-colors',
                    cta === c
                      ? 'bg-brand-500 text-white border-brand-500'
                      : 'bg-muted/50 border-border text-muted-foreground hover:text-foreground hover:border-brand-500/40'
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-danger-500 bg-danger-500/10 p-2.5 rounded-xl border border-danger-500/20">
              {errorMsg}
            </p>
          )}

          {/* Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={generating || !topic.trim()}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-medium transition-colors shadow-brand cursor-pointer"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {generating ? 'Crafting Detailed On-Brand Copy…' : 'Generate Marketing Copy'}
          </button>

          {/* Start New Draft Button */}
          {generated && (
            <button
              type="button"
              onClick={handleNewDraft}
              className="w-full mt-2 py-2 rounded-xl border border-border text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>📄 Start New Draft</span>
            </button>
          )}
        </motion.div>

        {/* ── Right Column: Structured Output & Variations ────────────────── */}
        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-card border border-border rounded-xl p-5 flex flex-col shadow-sm"
        >
          {/* Output Header */}
          <div className="flex items-center justify-between mb-3 pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-foreground text-sm">Marketing Output</h3>
              {generated && (
                <div className="flex items-center bg-muted/60 p-0.5 rounded-lg border border-border">
                  <button
                    onClick={() => setViewMode('formatted')}
                    className={cn(
                      'px-2 py-0.5 rounded text-[11px] font-medium transition-colors',
                      viewMode === 'formatted' ? 'bg-brand-500 text-white' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Formatted
                  </button>
                  <button
                    onClick={() => setViewMode('structured')}
                    className={cn(
                      'px-2 py-0.5 rounded text-[11px] font-medium transition-colors',
                      viewMode === 'structured' ? 'bg-brand-500 text-white' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Structured
                  </button>
                  <button
                    onClick={() => setViewMode('edit')}
                    className={cn(
                      'px-2 py-0.5 rounded text-[11px] font-medium transition-colors',
                      viewMode === 'edit' ? 'bg-brand-500 text-white' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Edit Copy
                  </button>
                </div>
              )}
            </div>

            {score !== null && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-500/10 border border-brand-500/20">
                  <ShieldCheck className="w-3.5 h-3.5 text-brand-500" />
                  <span className={cn('text-xs font-bold', getScoreColor(score))}>Brand Score: {score}</span>
                </div>
                <button
                  type="button"
                  onClick={handleOpenInConsistencyChecker}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-brand-500 bg-brand-500/10 border border-brand-500/30 hover:bg-brand-500/20 transition-colors shadow-2xs cursor-pointer"
                  title="Open in Consistency Checker to audit and auto-improve"
                >
                  <span>Audit / Improve</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Variations Tabs */}
          {generated && (
            <div className="flex items-center gap-2 mb-3">
              <button
                onClick={() => setActiveTab('primary')}
                className={cn(
                  'px-2.5 py-1 text-xs rounded-lg font-medium transition-colors',
                  activeTab === 'primary' ? 'bg-brand-500 text-white shadow-sm' : 'bg-muted text-muted-foreground hover:text-foreground'
                )}
              >
                Primary Copy
              </button>
              {variations.length > 0 && (
                <button
                  onClick={() => setActiveTab('var1')}
                  className={cn(
                    'px-2.5 py-1 text-xs rounded-lg font-medium transition-colors',
                    activeTab === 'var1' ? 'bg-brand-500 text-white shadow-sm' : 'bg-muted text-muted-foreground hover:text-foreground'
                  )}
                >
                  Variation 1
                </button>
              )}
              {variations.length > 1 && (
                <button
                  onClick={() => setActiveTab('var2')}
                  className={cn(
                    'px-2.5 py-1 text-xs rounded-lg font-medium transition-colors',
                    activeTab === 'var2' ? 'bg-brand-500 text-white shadow-sm' : 'bg-muted text-muted-foreground hover:text-foreground'
                  )}
                >
                  Variation 2
                </button>
              )}
            </div>
          )}

          {/* Quick Transform & Polish Toolbar (When Content Generated) */}
          {generated && (
            <div className="mb-3 p-2 rounded-xl bg-muted/40 border border-border flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mr-1">
                Refine:
              </span>

              {/* Expand Button */}
              <button
                type="button"
                disabled={!!transforming}
                onClick={() => handleTransform('expand')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-background border border-border text-foreground hover:border-brand-500/50 hover:text-brand-400 disabled:opacity-50 transition-colors shadow-xs"
              >
                {transforming === 'expand' ? (
                  <Loader2 className="w-3 h-3 animate-spin text-brand-500" />
                ) : (
                  <Maximize2 className="w-3 h-3 text-brand-500" />
                )}
                <span>Expand</span>
              </button>

              {/* Simplify Button */}
              <button
                type="button"
                disabled={!!transforming || autoImproving}
                onClick={() => handleTransform('simplify')}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-background border border-border text-foreground hover:border-brand-500/50 hover:text-brand-400 disabled:opacity-50 transition-colors shadow-xs"
              >
                {transforming === 'simplify' ? (
                  <Loader2 className="w-3 h-3 animate-spin text-cyan-400" />
                ) : (
                  <Minimize2 className="w-3 h-3 text-cyan-400" />
                )}
                <span>Simplify</span>
              </button>

              {/* Auto-Improve Voice (Conditional auto-replace if consistency score improves) */}
              <button
                type="button"
                disabled={autoImproving || !!transforming}
                onClick={handleAutoImproveVoice}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                title="Automatically improve copy if consistency score increases"
              >
                {autoImproving ? (
                  <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
                ) : (
                  <Sparkle className="w-3 h-3 text-emerald-400" />
                )}
                <span>Auto-Improve Voice</span>
              </button>

              {/* Change Tone Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  disabled={!!transforming}
                  onClick={() => {
                    setShowToneDropdown(!showToneDropdown);
                    setShowLengthDropdown(false);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-background border border-border text-foreground hover:border-brand-500/50 disabled:opacity-50 transition-colors shadow-xs"
                >
                  <SlidersHorizontal className="w-3 h-3 text-amber-400" />
                  <span>Tone: {selectedTone}</span>
                  <ChevronDown className="w-2.5 h-2.5 opacity-60" />
                </button>
                {showToneDropdown && (
                  <div className="absolute left-0 top-full mt-1 w-36 bg-card border border-border rounded-xl shadow-lg z-20 py-1">
                    {tones.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setSelectedTone(t);
                          handleTransform('change_tone', { targetTone: t });
                        }}
                        className={cn(
                          'w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors flex items-center justify-between',
                          selectedTone === t ? 'text-brand-500 font-bold' : 'text-foreground'
                        )}
                      >
                        {t}
                        {selectedTone === t && <Check className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Change Length Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  disabled={!!transforming}
                  onClick={() => {
                    setShowLengthDropdown(!showLengthDropdown);
                    setShowToneDropdown(false);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-background border border-border text-foreground hover:border-brand-500/50 disabled:opacity-50 transition-colors shadow-xs"
                >
                  <FileText className="w-3 h-3 text-emerald-400" />
                  <span className="capitalize">Length: {contentLength}</span>
                  <ChevronDown className="w-2.5 h-2.5 opacity-60" />
                </button>
                {showLengthDropdown && (
                  <div className="absolute left-0 top-full mt-1 w-44 bg-card border border-border rounded-xl shadow-lg z-20 py-1">
                    {LENGTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setContentLength(opt.id);
                          handleTransform('change_length', { targetLength: opt.id });
                        }}
                        className={cn(
                          'w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors flex items-center justify-between',
                          contentLength === opt.id ? 'text-brand-500 font-bold' : 'text-foreground'
                        )}
                      >
                        <span>{opt.label}</span>
                        {contentLength === opt.id && <Check className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {transformNotice && (
                <span className="text-[11px] font-semibold text-emerald-400 animate-fade-in ml-auto">
                  ✨ {transformNotice}
                </span>
              )}
            </div>
          )}

          {/* Output Display Body */}
          <div className="flex-1 relative overflow-y-auto">
            {!generated && !generating && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center gap-3 p-6">
                <div className="w-12 h-12 rounded-2xl bg-brand-500/10 flex items-center justify-center text-brand-500">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-semibold text-foreground text-sm">Ready to generate in-depth, on-brand copy</p>
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                    Enter any product, topic, or campaign on the left. The engine generates structured, informative content with examples adhering to {activeBrand?.name || 'your brand'}'s voice.
                  </p>
                </div>
              </div>
            )}

            {generating && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <div className="w-10 h-10 rounded-full border-2 border-brand-500/30 border-t-brand-500 animate-spin" />
                <p className="text-sm font-medium text-foreground">Generating and structuring detailed copy…</p>
                <p className="text-xs text-muted-foreground">Adhering to {activeBrand?.name || 'Brand'} guidelines</p>
              </div>
            )}

            {generated && !generating && (
              <div className="space-y-4">
                {/* Formatted View (Clean Typography, Headings, Bullets) */}
                {viewMode === 'formatted' && (
                  <div className="p-4 rounded-xl bg-background border border-border shadow-inner">
                    <FormattedCopyView
                      content={currentDisplayContent}
                      platform={selectedPlatform}
                      brandName={activeBrand?.name || 'Brand'}
                    />
                  </div>
                )}

                {/* Structured Cards View */}
                {viewMode === 'structured' && activeTab === 'primary' && structured && (
                  <div className="space-y-3.5">
                    {/* Headline */}
                    <div className="p-3.5 rounded-xl bg-muted/40 border border-border">
                      <p className="text-[10px] font-bold text-brand-500 uppercase tracking-wider mb-1">
                        📌 Hook / Headline
                      </p>
                      <h4 className="text-base font-bold text-foreground leading-snug">
                        {structured.headline || 'On-Brand Headline'}
                      </h4>
                    </div>

                    {/* Main Caption */}
                    <div className="p-3.5 rounded-xl bg-muted/40 border border-border">
                      <p className="text-[10px] font-bold text-brand-500 uppercase tracking-wider mb-1">
                        📝 Main Copy Body
                      </p>
                      <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                        {structured.mainCaption || currentDisplayContent}
                      </p>
                    </div>

                    {/* Key Benefits */}
                    {structured.keyBenefits?.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-muted/40 border border-border">
                        <p className="text-[10px] font-bold text-brand-500 uppercase tracking-wider mb-2">
                          ✨ Key Benefits & Selling Points
                        </p>
                        <ul className="space-y-1.5">
                          {structured.keyBenefits.map((b: string, i: number) => (
                            <li key={i} className="text-xs text-foreground flex items-start gap-2">
                              <span className="text-success-500 font-bold shrink-0">•</span>
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* CTA & Hashtags Bar */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl bg-muted/40 border border-border">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
                          🎯 Call to Action
                        </p>
                        <span className="inline-block px-3 py-1 rounded-lg bg-brand-500 text-white text-xs font-semibold shadow-sm">
                          {structured.cta}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl bg-muted/40 border border-border">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
                          🏷️ Platform Hashtags
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {structured.hashtags?.map((t: string) => (
                            <span
                              key={t}
                              className="text-[11px] px-2 py-0.5 rounded bg-brand-500/10 text-brand-500 font-medium"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Edit Copy View */}
                {viewMode === 'edit' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                      <span>Direct editor — edits automatically update copy</span>
                      <span>
                        {currentDisplayContent.length} chars |{' '}
                        {currentDisplayContent.trim().split(/\s+/).filter(Boolean).length} words
                      </span>
                    </div>
                    <textarea
                      className="w-full p-4 rounded-xl border border-border bg-background text-sm text-foreground resize-none focus:outline-none focus:ring-2 focus:ring-brand-500 font-sans leading-relaxed min-h-[380px]"
                      value={currentDisplayContent}
                      onChange={(e) => handleUpdateCurrentContent(e.target.value)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Bar */}
          {generated && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 mt-4 pt-4 border-t border-border flex-wrap"
            >
              <button
                onClick={handleGenerate}
                disabled={generating || !!transforming}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-xs font-medium hover:bg-accent transition-colors disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Regenerate
              </button>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-xs font-medium hover:bg-accent transition-colors"
              >
                {copied ? <CheckCircle className="w-3.5 h-3.5 text-success-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied Full Copy!' : 'Copy Full Copy'}
              </button>
              <button
                type="button"
                onClick={() => setViewMode(viewMode === 'edit' ? 'formatted' : 'edit')}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors',
                  viewMode === 'edit'
                    ? 'bg-brand-500/10 border-brand-500 text-brand-400'
                    : 'border-border hover:bg-accent text-foreground'
                )}
              >
                <Edit3 className="w-3.5 h-3.5" />
                {viewMode === 'edit' ? 'Done Editing' : 'Edit Copy'}
              </button>
              <div className="flex-1" />
              <button
                type="button"
                onClick={() => setShowInspector(!showInspector)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-xs font-medium hover:bg-accent transition-colors"
              >
                🔍 {showInspector ? 'Hide Model Context' : 'What the Model Saw'}
              </button>
              {userRole === 'WRITER' ? (
                <div className="flex items-center gap-2">
                  {submissionStatus === 'submitted' ? (
                    <>
                      <div className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Submitted to Admin ✓</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleStartNextPost}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-brand-500 to-indigo-500 hover:from-brand-600 hover:to-indigo-600 text-white shadow-sm transition-all cursor-pointer"
                        title="Keep this post in review and write your next post"
                      >
                        <span>✍️ Write Next Post (+)</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmitToAdmin}
                      disabled={submissionStatus === 'submitting' || !currentDisplayContent.trim()}
                      className={cn(
                        'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer',
                        fromConsistencyImprovement
                          ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg ring-2 ring-amber-400 ring-offset-2 ring-offset-background animate-pulse scale-105'
                          : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-amber-500/25'
                      )}
                    >
                      {submissionStatus === 'submitting' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {submissionStatus === 'submitting'
                          ? 'Submitting to Admin…'
                          : fromConsistencyImprovement
                          ? 'Submit Improved Copy to Admin'
                          : 'Submit to Admin'}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setShowFeedbackModal(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-danger-500/40 text-danger-400 hover:bg-danger-500/10 text-xs font-medium transition-colors"
                  >
                    ⚠️ {rejected ? 'Feedback Saved to Memory!' : 'Reject with Feedback'}
                  </button>
                  <button
                    onClick={handleApprove}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-success-500 hover:bg-success-600 text-white text-xs font-medium transition-colors shadow-sm cursor-pointer"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> {approved ? 'Approved & Saved to Memory!' : 'Approve & Save'}
                  </button>
                </>
              )}
            </motion.div>
          )}

          {/* Consistency Improvement Return Banner */}
          {fromConsistencyImprovement && submissionStatus !== 'submitted' && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-amber-500/10 border border-amber-500/40 text-amber-500 text-xs font-semibold flex items-center justify-between gap-3 shadow-xs mt-3"
            >
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  Higher-scoring copy loaded from Consistency Checker{score ? ` (Score: ${score}%)` : ''}. Review your copy in the editor and click <strong>Submit to Admin</strong> to send it for review!
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFromConsistencyImprovement(false)}
                className="text-xs text-muted-foreground hover:text-foreground p-1"
                title="Dismiss notice"
              >
                ✕
              </button>
            </motion.div>
          )}

          {/* Submission Feedback Banner */}
          {submissionMessage && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                'p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 mt-3',
                submissionStatus === 'submitted'
                  ? 'bg-success-500/10 border-success-500/30 text-success-600'
                  : 'bg-danger-500/10 border-danger-500/30 text-danger-500'
              )}
            >
              <div className="flex items-center gap-2">
                {submissionStatus === 'submitted' ? (
                  <CheckCircle className="w-4 h-4 text-success-500 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-danger-500 shrink-0" />
                )}
                <span>{submissionMessage}</span>
              </div>
              {submissionStatus === 'submitted' && (
                <span className="text-[10px] text-muted-foreground hidden sm:inline">
                  (You can edit copy and re-submit anytime)
                </span>
              )}
            </motion.div>
          )}

          {/* Rejection Feedback Modal / Dialog */}
          {showFeedbackModal && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-xl bg-danger-500/10 border border-danger-500/30 space-y-3 mt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-danger-400">Editorial Feedback to Train Brand Memory</span>
                <button type="button" onClick={() => setShowFeedbackModal(false)} className="text-muted-foreground hover:text-foreground text-xs">✕</button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Explain what needs improvement (e.g. "Too salesy", "Avoid saying 'cheap'", "Use 'customers' instead of 'users'"). This will be stored as an editorial rule for future generations.
              </p>
              <textarea
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="e.g. Avoid the word 'cheap', it sounds unprofessional. Use 'accessible' instead..."
                rows={2}
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-danger-500 resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFeedbackModal(false)}
                  className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={!feedbackText.trim()}
                  className="px-4 py-1.5 bg-danger-500 hover:bg-danger-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm cursor-pointer"
                >
                  Save Feedback to Brand Memory
                </button>
              </div>
            </motion.div>
          )}

          {/* What the Model Saw: Prompt & Context Inspector */}
          {showInspector && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="p-4 rounded-xl bg-muted/30 border border-border space-y-3 text-xs mt-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="font-bold text-foreground">🔍 Active Model Context & Persona</span>
                <span className="text-[10px] text-brand-500 font-mono">Brand: {activeBrand?.name || 'Default'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div>
                  <span className="font-semibold text-muted-foreground block">Tone of Voice:</span>
                  <span className="text-foreground">{activeBrand?.guidelines?.[0]?.toneOfVoice || 'Professional, data-driven'}</span>
                </div>
                <div>
                  <span className="font-semibold text-muted-foreground block">Writing Principles:</span>
                  <span className="text-foreground">{activeBrand?.guidelines?.[0]?.writingPrinciples || 'Concise, value-led'}</span>
                </div>
                <div>
                  <span className="font-semibold text-emerald-400 block">Preferred Vocabulary:</span>
                  <span className="text-foreground">{activeBrand?.guidelines?.[0]?.preferredVocabulary?.join(', ') || 'empower, streamline, scale'}</span>
                </div>
                <div>
                  <span className="font-semibold text-danger-400 block">Prohibited Terms:</span>
                  <span className="text-foreground">{activeBrand?.guidelines?.[0]?.prohibitedVocabulary?.join(', ') || 'cheap, basic, simple'}</span>
                </div>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
