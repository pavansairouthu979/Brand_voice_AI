import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useBrand } from '@/context/BrandContext';
import { apiGet, apiPost } from '@/lib/api';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { FlaskConical, Play, CheckCircle2, AlertTriangle, ArrowRight, Sparkles, Layers } from 'lucide-react';

const tooltipStyle = {
  background: '#1e1b4b',
  border: '1px solid #312e81',
  borderRadius: '8px',
  color: '#e0e7ff',
  fontSize: '12px',
};

const gridStroke = 'rgba(255,255,255,0.06)';
const tickStyle = { fontSize: 11, fill: '#94a3b8' };

export function AnalyticsPage() {
  const { activeBrand } = useBrand();
  const [monthly, setMonthly] = useState<Array<{ month: string; generated: number; approved: number; rejected: number }>>([]);
  const [scores, setScores] = useState<Array<{ week: string; score: number }>>([]);
  const [platforms, setPlatforms] = useState<Array<{ platform: string; count: number }>>([]);
  const [kpis, setKpis] = useState({ totalContent: 0, approvedContent: 0, rejectedContent: 0, avgConsistencyScore: 0, contentThisMonth: 0 });
  const [error, setError] = useState<string | null>(null);

  // Ablation experiment state
  const [ablationData, setAblationData] = useState<any>(null);
  const [runningAblation, setRunningAblation] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'ablation'>('overview');

  useEffect(() => {
    const params = activeBrand?.id ? { brandId: activeBrand.id } : undefined;
    setError(null);
    Promise.all([
      apiGet<any>('/analytics/dashboard', params),
      apiGet<any>('/analytics/trends', params),
      apiGet<any>('/analytics/ablation'),
    ])
      .then(([dashboard, trends, ablation]) => {
        if (dashboard?.kpis) setKpis(dashboard.kpis);
        setMonthly(trends?.monthly || []);
        setScores(trends?.weeklyScores || []);
        setPlatforms(trends?.platforms || []);
        if (ablation) setAblationData(ablation);
      })
      .catch((err: Error) => setError(err.message));
  }, [activeBrand?.id]);

  const handleRunAblation = async () => {
    setRunningAblation(true);
    try {
      const res: any = await apiPost('/analytics/ablation/run');
      if (res?.data) {
        setAblationData(res.data);
      }
    } catch (err: any) {
      console.error('Failed to run ablation:', err);
    } finally {
      setRunningAblation(false);
    }
  };

  const cards = [
    { label: 'Total content', value: kpis.totalContent },
    { label: 'Approved', value: kpis.approvedContent },
    { label: 'Rejected', value: kpis.rejectedContent },
    { label: 'This month', value: kpis.contentThisMonth },
    { label: 'Avg consistency', value: `${kpis.avgConsistencyScore}%` },
  ];

  // Prepare chart data for condition ablation
  const conditionChartData = ablationData?.meanScoresByCondition
    ? Object.entries(ablationData.meanScoresByCondition).map(([key, val]: [string, any]) => ({
        name: key.replace('_', ' ').replace('Full Memory', 'Memory'),
        Mailchimp: Math.round(val.mailchimp * 100),
        Stripe: Math.round(val.stripe * 100),
        Overall: Math.round(val.overall * 100),
      }))
    : [];

  return (
    <div className="p-6 space-y-6 max-w-screen-xl mx-auto">
      {/* ── Top Header & Tab Switcher ────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Analytics & Experimental Evaluation</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Performance metrics, brand trends, and PRD 4-condition ablation benchmark.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-card border border-border p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'overview'
                ? 'bg-brand-500 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Overview & Trends
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ablation')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'ablation'
                ? 'bg-brand-500 text-white shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            PRD Ablation Study
          </button>
        </div>
      </motion.div>

      {error && <p className="text-sm text-danger-500">{error}</p>}

      {/* ── Tab 1: Standard Overview ──────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {cards.map((card) => (
              <div key={card.label} className="bg-card border border-border rounded-xl p-4">
                <p className="text-xs text-muted-foreground">{card.label}</p>
                <p className="text-2xl font-bold text-foreground mt-1">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-xl p-5">
              <h2 className="font-semibold text-foreground mb-1">Content Generation Velocity</h2>
              <p className="text-xs text-muted-foreground mb-4">Last six months from saved content</p>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={monthly} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="month" tick={tickStyle} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={tickStyle} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                  <Area type="monotone" dataKey="generated" stroke="#8b5cf6" fill="#8b5cf633" strokeWidth={2} name="Generated" />
                  <Area type="monotone" dataKey="approved" stroke="#10b981" fill="#10b98133" strokeWidth={2} name="Approved" />
                  <Area type="monotone" dataKey="rejected" stroke="#ef4444" fill="none" strokeWidth={1.5} name="Rejected" />
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="bg-card border border-border rounded-xl p-5">
              <h2 className="font-semibold text-foreground mb-1">Consistency Score Trend</h2>
              <p className="text-xs text-muted-foreground mb-4">Average composite score by week</p>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={scores.length ? scores : [{ week: '—', score: 0 }]} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="week" tick={tickStyle} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={tickStyle} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="score" stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 3 }} name="Avg score" />
                </LineChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="xl:col-span-2 bg-card border border-border rounded-xl p-5">
              <h2 className="font-semibold text-foreground mb-1">Platform Distribution</h2>
              <p className="text-xs text-muted-foreground mb-4">Content volume created across target marketing channels</p>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={platforms} barSize={22} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="platform" tick={tickStyle} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={tickStyle} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Pieces" />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>
          </div>
        </div>
      )}

      {/* ── Tab 2: PRD Ablation Experiment & Memory Scenario ─────────────────── */}
      {activeTab === 'ablation' && (
        <div className="space-y-6">
          {/* Action Bar */}
          <div className="bg-card border border-border rounded-xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <FlaskConical className="w-5 h-5 text-brand-500" />
                <h2 className="text-lg font-bold text-foreground">PRD 4-Condition Ablation Study (64 Generations)</h2>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Evaluates voice accuracy across (A) No Context, (B) Profile Only, (C) Profile + Few-Shot Examples, (D) Full Profile + Examples + Memory.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunAblation}
              disabled={runningAblation}
              className="flex items-center gap-2 px-4 py-2 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm transition-all"
            >
              <Play className="w-3.5 h-3.5" />
              {runningAblation ? 'Running Benchmark...' : 'Re-Run Ablation Benchmark'}
            </button>
          </div>

          {/* Ablation Bar Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="bg-card border border-border rounded-xl p-5">
              <h3 className="font-semibold text-foreground text-sm mb-1">Composite Score by Condition (%)</h3>
              <p className="text-xs text-muted-foreground mb-4">Mailchimp vs Stripe comparison across the 4 experimental layers</p>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={conditionChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="name" tick={tickStyle} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={tickStyle} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Mailchimp" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Stripe" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Overall" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Condition Breakdown Table */}
            <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
              <div>
                <h3 className="font-semibold text-foreground text-sm mb-1">Component Metric Breakdown</h3>
                <p className="text-xs text-muted-foreground mb-3">Formula: 0.4 × Similarity + 0.3 × Feature Match + 0.3 × LLM Judge</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="text-[11px] text-muted-foreground uppercase border-b border-border">
                      <tr>
                        <th className="py-2">Condition</th>
                        <th className="py-2">Similarity (0.4)</th>
                        <th className="py-2">Feature (0.3)</th>
                        <th className="py-2">Judge (0.3)</th>
                        <th className="py-2 font-bold text-foreground">Composite</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {ablationData?.meanScoresByCondition &&
                        Object.entries(ablationData.meanScoresByCondition).map(([k, v]: [string, any]) => (
                          <tr key={k} className="hover:bg-accent/30">
                            <td className="py-2.5 font-medium text-foreground">{v.condition.split(':')[0]}</td>
                            <td className="py-2.5 text-muted-foreground">{(v.similarity * 100).toFixed(1)}%</td>
                            <td className="py-2.5 text-muted-foreground">{(v.featureMatch * 100).toFixed(1)}%</td>
                            <td className="py-2.5 text-muted-foreground">{(v.judge * 100).toFixed(1)}%</td>
                            <td className="py-2.5 font-bold text-emerald-400">{(v.overall * 100).toFixed(1)}%</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                <span>Dataset artifact saved:</span>
                <span className="font-mono bg-background px-2 py-0.5 rounded border border-border">results/ablation.csv</span>
              </div>
            </div>
          </div>

          {/* Scripted Memory Scenario Test Box */}
          {ablationData?.memoryTestScenario && (
            <div className="bg-card border border-border rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-brand-500" />
                <h3 className="font-bold text-foreground text-base">Scripted Memory Adaptation Test</h3>
                <span className="text-[10px] bg-brand-500/10 text-brand-400 font-semibold px-2 py-0.5 rounded-full border border-brand-500/20">
                  Brand: {ablationData.memoryTestScenario.brand}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Demonstration of the feedback loop: initial output triggers human editorial feedback, which updates the memory store and guides subsequent generation.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Before Memory */}
                <div className="p-4 rounded-xl bg-background border border-danger-500/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-danger-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> Before Memory (Initial Draft)
                    </span>
                    <span className="text-xs font-mono font-bold text-danger-400">
                      Score: {Math.round(ablationData.memoryTestScenario.beforeMemory.compositeScore * 100)}%
                    </span>
                  </div>
                  <p className="text-xs text-foreground bg-card p-3 rounded-lg border border-border leading-relaxed italic">
                    "{ablationData.memoryTestScenario.beforeMemory.output}"
                  </p>
                  <p className="text-[11px] text-danger-400/90 font-medium">
                    ⚠️ {ablationData.memoryTestScenario.beforeMemory.avoidedTermDetected}
                  </p>
                </div>

                {/* After Memory */}
                <div className="p-4 rounded-xl bg-background border border-emerald-500/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> After Memory Recall (Adapted)
                    </span>
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      Score: {Math.round(ablationData.memoryTestScenario.afterMemory.compositeScore * 100)}%
                    </span>
                  </div>
                  <p className="text-xs text-foreground bg-card p-3 rounded-lg border border-border leading-relaxed">
                    "{ablationData.memoryTestScenario.afterMemory.output}"
                  </p>
                  <p className="text-[11px] text-emerald-400 font-medium">
                    ✨ {ablationData.memoryTestScenario.afterMemory.improvement}
                  </p>
                </div>
              </div>

              {/* Memory Transition Banner */}
              <div className="bg-brand-500/10 border border-brand-500/30 p-3 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-brand-300">User Editorial Feedback: </span>
                  <span className="text-foreground">{ablationData.memoryTestScenario.userFeedback}</span>
                </div>
                <span className="font-mono text-[11px] text-brand-400 shrink-0">results/memory_test.json</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
