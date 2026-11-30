import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck, Loader2, Sparkles, AlertTriangle, CheckCircle,
  Info, Copy, Trash2, Clipboard, History, ChevronDown, Check,
  Building2, ArrowRight, Zap, RefreshCw, Send,
} from 'lucide-react';
import { cn, getScoreColor, getScoreLabel } from '@/lib/utils';
import { apiPost, apiGet, apiPut, apiPatch } from '@/lib/api';
import { useBrand } from '@/context/BrandContext';

interface Issue {
  type: 'tone' | 'vocabulary' | 'style' | 'structure';
  severity: 'low' | 'medium' | 'high';
  description: string;
  suggestion?: string;
}

interface ConsistencyReportData {
  overallScore: number;
  toneScore: number;
  vocabularyScore: number;
  writingStyleScore: number;
  sentenceStructureScore: number;
  issues: Issue[];
  suggestions: string[];
}

const severityColor = {
  high: 'bg-danger-500/10 text-danger-600 border-danger-500/20',
  medium: 'bg-warning-500/10 text-warning-600 border-warning-500/20',
  low: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
};

const platforms = [
  { id: 'INSTAGRAM', label: 'Instagram' },
  { id: 'LINKEDIN', label: 'LinkedIn' },
  { id: 'TWITTER', label: 'X / Twitter' },
  { id: 'EMAIL', label: 'Email' },
  { id: 'BLOG', label: 'Blog' },
  { id: 'ECOMMERCE', label: 'E-commerce' },
];

export function ConsistencyCheckerPage() {
  const navigate = useNavigate();
  const { brands, activeBrand, switchBrand } = useBrand();

  const [content, setContent] = useState('');
  const [activeContentId, setActiveContentId] = useState<string | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState('INSTAGRAM');
  const [checking, setChecking] = useState(false);
  const [report, setReport] = useState<ConsistencyReportData | null>(null);
  const [improving, setImproving] = useState(false);
  const [improved, setImproved] = useState('');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [scoreImprovement, setScoreImprovement] = useState<{
    from: number;
    to: number;
    contentId?: string | null;
  } | null>(null);
  const [directSubmitting, setDirectSubmitting] = useState(false);
  const [directSubmitted, setDirectSubmitted] = useState(false);

  // Past content modal
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [pastContents, setPastContents] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const activeBrandName = activeBrand?.name || 'Active Brand';

  // Load active draft from Writer Editor on initial mount if available (scoped strictly to active brand)
  useEffect(() => {
    try {
      const draftStr = localStorage.getItem('brandvoice_active_draft');
      if (draftStr) {
        const draft = JSON.parse(draftStr);
        if (draft.content && !content) {
          if (!draft.brandId || !activeBrand || draft.brandId === activeBrand.id) {
            setContent(draft.content);
            if (draft.contentId) setActiveContentId(draft.contentId);
            if (draft.platform) setSelectedPlatform(draft.platform);
          }
        }
      }
    } catch (e) {
      console.warn('Could not read active draft:', e);
    }
  }, [activeBrand]);

  // When active brand switches, reset state and load incoming brand's draft
  const prevCheckerBrandId = useRef<string | null>(activeBrand?.id || null);
  useEffect(() => {
    if (activeBrand && prevCheckerBrandId.current && prevCheckerBrandId.current !== activeBrand.id) {
      prevCheckerBrandId.current = activeBrand.id;
      setReport(null);
      setImproved('');
      setSyncStatus(null);
      try {
        const draftStr = localStorage.getItem('brandvoice_active_draft');
        if (draftStr) {
          const draft = JSON.parse(draftStr);
          if (draft.brandId === activeBrand.id && draft.content) {
            setContent(draft.content);
            setActiveContentId(draft.contentId || null);
            if (draft.platform) setSelectedPlatform(draft.platform);
            return;
          }
        }
      } catch (e) { }
      // Incoming brand has no active draft -> reset cleanly so previous brand's text never leaks!
      setContent('');
      setActiveContentId(null);
    } else if (activeBrand) {
      prevCheckerBrandId.current = activeBrand.id;
    }
  }, [activeBrand?.id]);

  // Fetch past generated content when opening modal
  const openHistoryModal = async () => {
    setShowHistoryModal(true);
    setLoadingHistory(true);
    try {
      const res: any = await apiGet('/content', {
        brandId: activeBrand?.id,
        limit: 15,
      });
      if (res && Array.isArray(res.items)) {
        setPastContents(res.items);
      }
    } catch (e: any) {
      console.warn('Could not load past content:', e.message);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSelectPastContent = (item: any) => {
    setContent(item.content);
    setActiveContentId(item.id || null);
    if (item.platform) setSelectedPlatform(item.platform);
    setShowHistoryModal(false);
    setReport(null);
    setImproved('');
    setSyncStatus(null);
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setContent(text);
      }
    } catch (e) {
      console.warn('Clipboard read failed:', e);
    }
  };

  const handleClear = () => {
    setContent('');
    setReport(null);
    setImproved('');
    setErrorMsg(null);
  };

  const handleCheck = async () => {
    if (!content.trim()) return;
    setChecking(true);
    setErrorMsg(null);
    setImproved('');

    try {
      const res: any = await apiPost('/consistency/check', {
        content: content.trim(),
        brandId: activeBrand?.id,
        platform: selectedPlatform,
      });
      setReport(res);
    } catch (err: any) {
      console.error('Check failed:', err);
      setErrorMsg(err.message || 'Consistency audit failed. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  const handleImprove = async () => {
    if (!content.trim() || !report) return;
    setImproving(true);
    setErrorMsg(null);
    setSyncStatus(null);

    try {
      const currentScore = report.overallScore;

      // 1. Generate candidate revision using consistency improve engine
      const res: any = await apiPost('/consistency/improve', {
        content,
        report,
        brandId: activeBrand?.id,
      });

      const candidateContent = res?.improvedContent;
      if (!candidateContent) {
        throw new Error('Could not generate improved content.');
      }

      // 2. Audit the candidate revision to measure its actual consistency score
      const newReport: any = await apiPost('/consistency/check', {
        content: candidateContent,
        brandId: activeBrand?.id,
        platform: selectedPlatform,
      });

      const newScore = newReport?.overallScore ?? 0;

      // 3. Conditional auto-replacement based on score improvement
      if (newScore > currentScore) {
        // Score improved: Automatically replace content and save
        setContent(candidateContent);
        setReport(newReport);
        setImproved('');

        // Record improvement info for return navigation and banner
        setScoreImprovement({
          from: currentScore,
          to: newScore,
          contentId: activeContentId,
        });
        setDirectSubmitted(false);

        // Fetch existing studio state to preserve topic, audience, etc.
        let existingState: any = {};
        try {
          if (activeBrand?.id) {
            const raw = localStorage.getItem(`brandvoice_studio_state_${activeBrand.id}`);
            if (raw) existingState = JSON.parse(raw);
          }
        } catch (e) {}

        // Persist to localStorage active draft and studio state
        const updatedDraft = {
          ...existingState,
          contentId: activeContentId,
          content: candidateContent,
          generated: candidateContent,
          platform: selectedPlatform,
          brandId: activeBrand?.id,
          score: newScore,
          fromImprovement: true,
          submissionStatus: 'idle',
          submissionMessage: null,
          updatedAt: Date.now(),
        };
        localStorage.setItem('brandvoice_active_draft', JSON.stringify(updatedDraft));
        localStorage.setItem('brandvoice_studio_persistent_state', JSON.stringify(updatedDraft));
        if (activeBrand?.id) {
          localStorage.setItem(`brandvoice_studio_state_${activeBrand.id}`, JSON.stringify(updatedDraft));
        }

        // Broadcast real-time synchronization to Writer Editor
        window.dispatchEvent(
          new CustomEvent('brandvoice-content-synced', {
            detail: {
              contentId: activeContentId,
              content: candidateContent,
              platform: selectedPlatform,
              brandId: activeBrand?.id,
              score: newScore,
              fromImprovement: true,
            },
          })
        );

        // Immediately save to database if tracked
        if (activeContentId) {
          try {
            await apiPut(`/content/${activeContentId}`, { content: candidateContent });
            setSyncStatus(`✓ Consistency score improved from ${currentScore}% to ${newScore}%! Automatically replaced existing content and saved.`);
          } catch (err: any) {
            console.error('Failed to save to backend:', err);
            setSyncStatus(`✓ Consistency score improved from ${currentScore}% to ${newScore}%! Automatically replaced in editor.`);
          }
        } else {
          setSyncStatus(`✓ Consistency score improved from ${currentScore}% to ${newScore}%! Automatically replaced in editor.`);
        }
      } else {
        // Score decreased or did not improve: keep original content completely unchanged!
        setImproved('');
        setSyncStatus(null);
        setScoreImprovement(null);
        setErrorMsg(
          `AI revision scored ${newScore}% (current score is ${currentScore}%). Original content was preserved unchanged to protect brand consistency.`
        );
      }
    } catch (err: any) {
      console.error('Improvement failed:', err);
      setErrorMsg(err.message || 'Could not improve content.');
    } finally {
      setImproving(false);
    }
  };

  const handleAcceptImprovement = async () => {
    const newContent = improved;
    setContent(newContent);
    setImproved('');
    setSyncStatus('Saving changes and synchronizing with Writer Editor…');

    const oldScore = report?.overallScore || 0;

    let existingState: any = {};
    try {
      if (activeBrand?.id) {
        const raw = localStorage.getItem(`brandvoice_studio_state_${activeBrand.id}`);
        if (raw) existingState = JSON.parse(raw);
      }
    } catch (e) {}

    // 1. Immediately update localStorage active draft
    const updatedDraft = {
      ...existingState,
      contentId: activeContentId,
      content: newContent,
      generated: newContent,
      platform: selectedPlatform,
      brandId: activeBrand?.id,
      fromImprovement: true,
      submissionStatus: 'idle',
      submissionMessage: null,
      updatedAt: Date.now(),
    };
    localStorage.setItem('brandvoice_active_draft', JSON.stringify(updatedDraft));
    if (activeBrand?.id) {
      localStorage.setItem(`brandvoice_studio_state_${activeBrand.id}`, JSON.stringify(updatedDraft));
    }

    // 2. Broadcast custom synchronization event to Writer Editor in real time
    window.dispatchEvent(
      new CustomEvent('brandvoice-content-synced', {
        detail: {
          contentId: activeContentId,
          content: newContent,
          platform: selectedPlatform,
          brandId: activeBrand?.id,
          fromImprovement: true,
        },
      })
    );

    // 3. Immediately save changes to backend database if contentId is tracked
    if (activeContentId) {
      try {
        await apiPut(`/content/${activeContentId}`, { content: newContent });
        setSyncStatus('✓ Saved to database and synchronized with Writer Editor!');
      } catch (err: any) {
        console.error('Failed to save content update to backend:', err);
        setSyncStatus('✓ Synchronized with Writer Editor!');
      }
    } else {
      setSyncStatus('✓ Synchronized with Writer Editor!');
    }

    // 4. Re-run check on improved content to show new score
    try {
      const res: any = await apiPost('/consistency/check', {
        content: newContent,
        brandId: activeBrand?.id,
        platform: selectedPlatform,
      });
      setReport(res);
      const newScore = res?.overallScore ?? 0;
      if (newScore > oldScore) {
        setScoreImprovement({
          from: oldScore,
          to: newScore,
          contentId: activeContentId,
        });
        setDirectSubmitted(false);
        const updatedWithScore = {
          ...updatedDraft,
          score: newScore,
        };
        localStorage.setItem('brandvoice_active_draft', JSON.stringify(updatedWithScore));
        if (activeBrand?.id) {
          localStorage.setItem(`brandvoice_studio_state_${activeBrand.id}`, JSON.stringify(updatedWithScore));
        }
      }
    } catch (e) { }
  };

  const handleDirectSubmitToAdmin = async () => {
    if (!content.trim()) return;
    setDirectSubmitting(true);
    setErrorMsg(null);
    try {
      let targetId = activeContentId;
      if (!targetId) {
        const createRes: any = await apiPost('/content', {
          brandId: activeBrand?.id,
          platform: selectedPlatform,
          topic: 'Improved Content from Consistency Checker',
          content: content,
          status: 'IN_REVIEW',
          consistencyScore: report?.overallScore ?? 95,
        });
        targetId = createRes?.id;
        if (targetId) setActiveContentId(targetId);
      } else {
        await apiPatch(`/content/${targetId}/status`, { status: 'IN_REVIEW' });
      }
      setDirectSubmitted(true);
      setSyncStatus('✓ Successfully submitted to Admin for review!');
    } catch (err: any) {
      console.error('Direct submission failed:', err);
      setErrorMsg(err.message || 'Failed to submit to Admin.');
    } finally {
      setDirectSubmitting(false);
    }
  };

  const loadSampleCompliant = () => {
    const preferred = activeBrand?.guidelines?.[0]?.preferredVocabulary || [];
    const keywords = preferred.length > 0 ? preferred.slice(0, 4).join(', ') : 'innovation, quality, and precision';
    setContent(
      `At ${activeBrandName}, we are dedicated to delivering authentic, exceptional value to our community. Driven by ${keywords}, our mission is to deliver excellence and earn lasting trust.`
    );
  };

  const loadSampleViolations = () => {
    const prohibited = activeBrand?.guidelines?.[0]?.prohibitedVocabulary || ['cheap', 'basic', 'obviously'];
    setContent(
      `This solution is very ${prohibited[0] || 'cheap'} and ${prohibited[1] || 'basic'}. It is ${prohibited[2] || 'obviously'} mediocre and simply doesn't care about customer experience or genuine quality.`
    );
  };

  const scores = report
    ? [
      { label: 'Tone Adherence', score: report.toneScore, weight: '35%' },
      { label: 'Vocabulary Alignment', score: report.vocabularyScore, weight: '25%' },
      { label: 'Writing Style', score: report.writingStyleScore, weight: '25%' },
      { label: 'Content Structure', score: report.sentenceStructureScore, weight: '15%' },
    ]
    : [];

  return (
    <div className="p-6 space-y-6 max-w-screen-xl mx-auto">
      {/* ── Header & Brand Selector ────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500/10 flex items-center justify-center text-brand-500">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Brand Consistency Checker</h1>
              <p className="text-muted-foreground text-xs sm:text-sm">
                Audit copy in real time against{' '}
                <span className="font-semibold text-brand-500">{activeBrandName}</span> voice guidelines
              </p>
            </div>
          </div>

          {/* Active Brand Switcher Pill */}
          <div className="flex items-center gap-2 bg-card border border-border px-3 py-1.5 rounded-xl self-start md:self-auto">
            <Building2 className="w-4 h-4 text-brand-500 shrink-0" />
            <span className="text-xs text-muted-foreground font-medium">Auditing For:</span>
            <select
              value={activeBrand?.id || ''}
              onChange={(e) => switchBrand(e.target.value)}
              className="bg-transparent text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id} className="bg-card text-foreground">
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </motion.div>

      {/* ── Main Workspace Grid ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Left Column (3/5): Input & Controls */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="xl:col-span-3 space-y-4"
        >
          <div className="bg-card border border-border rounded-2xl p-5 space-y-4 shadow-sm">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
              {/* Platform Selector */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground font-medium">Platform:</span>
                <select
                  value={selectedPlatform}
                  onChange={(e) => setSelectedPlatform(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-border bg-background text-xs font-medium text-foreground focus:outline-none"
                >
                  {platforms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Utility Action Buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePaste}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border hover:bg-accent text-xs font-medium text-muted-foreground transition-colors"
                  title="Paste from clipboard"
                >
                  <Clipboard className="w-3.5 h-3.5" />
                  <span>Paste</span>
                </button>

                <button
                  type="button"
                  onClick={openHistoryModal}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border hover:bg-accent text-xs font-medium text-muted-foreground transition-colors"
                  title="Select from previously generated content"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Past Content</span>
                </button>

                <button
                  type="button"
                  onClick={handleClear}
                  disabled={!content}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border hover:bg-accent text-xs font-medium text-muted-foreground disabled:opacity-40 transition-colors"
                  title="Clear editor"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            {/* Quick Test Samples */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-muted-foreground">Quick Test:</span>
              <button
                type="button"
                onClick={loadSampleCompliant}
                className="text-[11px] px-2.5 py-0.5 rounded-md bg-success-500/10 text-success-600 hover:bg-success-500/20 font-medium transition-colors"
              >
                ✨ On-Brand Sample
              </button>
              <button
                type="button"
                onClick={loadSampleViolations}
                className="text-[11px] px-2.5 py-0.5 rounded-md bg-danger-500/10 text-danger-600 hover:bg-danger-500/20 font-medium transition-colors"
              >
                ⚠️ Intentional Violations
              </button>
            </div>

            {/* Large Content Input */}
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`Paste or type marketing copy here to audit against ${activeBrandName} voice rules...`}
              className="w-full min-h-[260px] p-4 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-brand-500 font-sans leading-relaxed"
            />

            {errorMsg && (
              <p className="text-xs text-danger-500 bg-danger-500/10 p-2.5 rounded-xl border border-danger-500/20">
                {errorMsg}
              </p>
            )}

            {/* Score Improvement & Return to Content Studio / Direct Submit Banner */}
            {scoreImprovement && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-brand-500/15 border-2 border-emerald-500/40 text-foreground text-xs space-y-3 shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-white shrink-0 mt-0.5 shadow-xs">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-foreground">Consistency Score Increased!</span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                          {scoreImprovement.from}% → {scoreImprovement.to}% (+{scoreImprovement.to - scoreImprovement.from}%)
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        Your copy was upgraded to the higher-scoring version. Return to Content Studio to review and submit to Admin, or submit directly for review with one click!
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScoreImprovement(null)}
                    className="text-xs text-muted-foreground hover:text-foreground p-1 rounded-md"
                    title="Dismiss"
                  >
                    ✕
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/studio?fromImprove=true')}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold transition-all shadow-brand flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                  >
                    <span>✍️ Return to Content Studio to Submit to Admin</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={directSubmitting || directSubmitted}
                    onClick={handleDirectSubmitToAdmin}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                  >
                    {directSubmitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : directSubmitted ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{directSubmitted ? 'Submitted to Admin ✓' : 'Submit Directly to Admin'}</span>
                  </button>
                </div>
              </motion.div>
            )}

            {syncStatus && !scoreImprovement && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3.5 rounded-xl bg-success-500/10 border border-success-500/30 text-success-600 text-xs font-semibold flex items-center justify-between gap-3 shadow-xs"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-success-500 shrink-0" />
                  <span>{syncStatus}</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="px-3 py-1.5 rounded-lg bg-success-500 hover:bg-success-600 text-white text-xs font-bold transition-colors flex items-center gap-1 shrink-0 cursor-pointer shadow-sm"
                >
                  <span>Open Writer Editor</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}

            {/* Footer with Character Count & Check Button */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground font-mono">
                {content.length} characters • {content.trim() ? content.trim().split(/\s+/).length : 0} words
              </span>

              <button
                onClick={handleCheck}
                disabled={!content.trim() || checking}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-sm font-semibold transition-colors shadow-brand"
              >
                {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                {checking ? 'Auditing with AI…' : 'Check Consistency'}
              </button>
            </div>
          </div>

          {/* ── Detected Issues Panel ────────────────────────────────────────── */}
          <AnimatePresence>
            {report && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-card border border-border rounded-2xl p-5 space-y-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-foreground text-sm">
                      Audit Findings ({report.issues.length})
                    </h3>
                  </div>

                  {report.issues.length > 0 && (
                    <button
                      onClick={handleImprove}
                      disabled={improving}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-xs font-semibold transition-colors shadow-brand"
                    >
                      {improving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      {improving ? 'Rewriting…' : 'Improve with AI'}
                    </button>
                  )}
                </div>

                {report.issues.length === 0 ? (
                  <div className="p-4 rounded-xl bg-success-500/10 border border-success-500/20 flex items-center gap-2.5 text-success-600 text-sm font-medium">
                    <CheckCircle className="w-5 h-5 shrink-0" />
                    <span>Flawless brand compliance! No voice, vocabulary, or style discrepancies detected.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {report.issues.map((issue, idx) => (
                      <div
                        key={idx}
                        className={cn('flex items-start gap-3 p-3 rounded-xl border', severityColor[issue.severity])}
                      >
                        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider">
                              [{issue.type}]
                            </span>
                            <span className="text-xs font-semibold">{issue.description}</span>
                          </div>
                          {issue.suggestion && (
                            <p className="text-xs mt-1 opacity-90 leading-relaxed">
                              💡 <strong>Tip:</strong> {issue.suggestion}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── AI-Improved Output ─────────────────────────────────────────── */}
          <AnimatePresence>
            {improved && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-card border border-success-500/40 rounded-2xl p-5 space-y-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-success-500" />
                    <h3 className="font-bold text-foreground text-sm">AI-Improved Version</h3>
                  </div>
                  <span className="text-[11px] font-bold text-success-600 bg-success-500/10 px-2.5 py-0.5 rounded-full">
                    Optimized for {activeBrandName}
                  </span>
                </div>

                <div className="text-sm text-foreground whitespace-pre-wrap leading-relaxed bg-success-500/5 p-4 rounded-xl border border-success-500/20 font-sans">
                  {improved}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={handleAcceptImprovement}
                    className="flex-1 py-2.5 rounded-xl bg-success-500 hover:bg-success-600 text-white text-xs font-bold transition-colors shadow-sm"
                  >
                    Accept & Replace Copy
                  </button>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(improved);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-border hover:bg-accent text-xs font-medium transition-colors flex items-center gap-1.5"
                  >
                    {copied ? <CheckCircle className="w-3.5 h-3.5 text-success-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Right Column (2/5): Consistency Score Panel */}
        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.15 }}
          className="xl:col-span-2 space-y-4"
        >
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-foreground text-sm">Consistency Evaluation</h3>

            {!report ? (
              <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-muted/60 flex items-center justify-center">
                  <Info className="w-6 h-6 text-muted-foreground/60" />
                </div>
                <div>
                  <p className="font-semibold text-foreground text-sm">No analysis performed yet</p>
                  <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                    Paste content into the editor and click "Check Consistency" to generate detailed scores.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* Big Overall Score Meter */}
                <div className="flex flex-col items-center justify-center py-2">
                  <div className={cn('text-6xl font-black tracking-tight', getScoreColor(report.overallScore))}>
                    {report.overallScore}
                  </div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mt-1">
                    {getScoreLabel(report.overallScore)} Compliance
                  </p>
                </div>

                {/* Weighted Sub-Scores */}
                <div className="space-y-3 pt-3 border-t border-border">
                  {scores.map((s) => (
                    <div key={s.label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-foreground">
                          {s.label} <span className="text-muted-foreground font-normal">({s.weight})</span>
                        </span>
                        <span className={cn('font-bold', getScoreColor(s.score))}>
                          {s.score}/100
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={cn(
                            'h-full transition-all duration-500 rounded-full',
                            s.score >= 80 ? 'bg-success-500' : s.score >= 60 ? 'bg-warning-500' : 'bg-danger-500'
                          )}
                          style={{ width: `${s.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Key Recommendations */}
                {report.suggestions.length > 0 && (
                  <div className="pt-3 border-t border-border space-y-2">
                    <h4 className="text-xs font-bold text-foreground uppercase tracking-wide">
                      Recommendations
                    </h4>
                    <ul className="text-xs text-muted-foreground space-y-1.5 list-disc list-inside">
                      {report.suggestions.map((s, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>

      {/* ── Select Past Content Modal ─────────────────────────────────────── */}
      <AnimatePresence>
        {showHistoryModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-card border border-border rounded-2xl p-6 max-w-lg w-full space-y-4 shadow-2xl max-h-[80vh] flex flex-col"
            >
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <div>
                  <h3 className="font-bold text-foreground text-sm">Select Past Content</h3>
                  <p className="text-xs text-muted-foreground">Load previously generated copy for {activeBrandName}</p>
                </div>
                <button
                  onClick={() => setShowHistoryModal(false)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 py-1">
                {loadingHistory ? (
                  <div className="py-8 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading past content…
                  </div>
                ) : pastContents.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted-foreground">
                    No generated content found for this brand yet.
                  </div>
                ) : (
                  pastContents.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleSelectPastContent(item)}
                      className="p-3 rounded-xl border border-border bg-background hover:bg-muted/70 cursor-pointer transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-brand-500 uppercase">{item.platform}</span>
                        <span className="text-muted-foreground">
                          Score: {item.consistencyScore || 90}
                        </span>
                      </div>
                      <p className="text-xs text-foreground line-clamp-2 leading-relaxed">
                        {item.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
