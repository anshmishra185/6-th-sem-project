import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Cpu,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  compareAllModels,
  fetchAvailableModels,
  fetchBestModel,
  type BestModelResponse,
  type CompareAllResponse,
  type DetailedModelInfo,
  type SelectionCriterion,
} from '../services/multiModelApi';
import type { ClassificationRequest } from '../types';
import { formatDateTime, formatNumber } from '../utils/format';
import { Badge } from '../components/common/Badge';
import { MultiModelVisual } from '../components/modules';
import { ChartCard } from '../components/charts/ChartCard';
import { StatusBanner } from '../components/common/StatusBanner';
import { EmptyState, SkeletonBlock } from '../components/common/EmptyState';
import { PredictionForm } from '../components/forms/PredictionForm';
import { RegressionCentreSection } from '../components/regression/RegressionCentreSection';
import { useToast } from '../components/common/Toast';

type MetricKey = 'roc_auc' | 'f1_score' | 'accuracy' | 'precision' | 'recall' | 'batch_inference_ms_214k';

const METRIC_OPTIONS: { key: MetricKey; label: string; lowerIsBetter?: boolean }[] = [
  { key: 'roc_auc', label: 'ROC-AUC' },
  { key: 'f1_score', label: 'F1-score' },
  { key: 'accuracy', label: 'Accuracy' },
  { key: 'precision', label: 'Precision' },
  { key: 'recall', label: 'Recall' },
  { key: 'batch_inference_ms_214k', label: 'Batch Inference (ms)', lowerIsBetter: true },
];

const CRITERION_OPTIONS: { key: SelectionCriterion; label: string }[] = [
  { key: 'balanced', label: 'Balanced (AUC + F1 + Speed)' },
  { key: 'roc_auc', label: 'ROC-AUC' },
  { key: 'f1_score', label: 'F1-score' },
  { key: 'speed', label: 'Inference Speed' },
];

const MODEL_COLORS: Record<string, string> = {
  catboost: '#00D4FF',
  xgboost: '#22C55E',
  lightgbm: '#A78BFA',
};

function fmt(val: number | null | undefined, digits = 4, suffix = ''): string {
  if (val === null || val === undefined) return '—';
  return `${val.toFixed(digits)}${suffix}`;
}

export const ModelPerformance: React.FC = () => {
  const { addToast } = useToast();
  const [models, setModels] = useState<DetailedModelInfo[]>([]);
  const [best, setBest] = useState<BestModelResponse | null>(null);
  const [criterion, setCriterion] = useState<SelectionCriterion>('balanced');
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>('roc_auc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Compare All Models state
  const [comparing, setComparing] = useState(false);
  const [compareResult, setCompareResult] = useState<CompareAllResponse | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);

  const loadAll = async (crit: SelectionCriterion = criterion) => {
    setLoading(true);
    setError(null);
    try {
      const [avail, bestRes] = await Promise.all([
        fetchAvailableModels(),
        fetchBestModel(crit),
      ]);
      setModels(avail.models);
      setBest(bestRes);
    } catch {
      setError('Backend Multi-Model API is unreachable. Ensure FastAPI is running on port 8000.');
      setModels([]);
      setBest(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll(criterion);
  }, []);

  const handleCriterionChange = async (next: SelectionCriterion) => {
    setCriterion(next);
    try {
      const bestRes = await fetchBestModel(next);
      setBest(bestRes);
    } catch {
      addToast({ type: 'warning', title: 'Could not update best-model criterion', message: 'Backend unreachable.' });
    }
  };

  const handleCompareSubmit = async (values: ClassificationRequest) => {
    setComparing(true);
    setCompareError(null);
    try {
      const res = await compareAllModels(values);
      setCompareResult(res);
      addToast({
        type: res.agreement.disagreement ? 'warning' : 'success',
        title: 'All Models Compared',
        message: res.agreement.summary,
      });
    } catch {
      setCompareResult(null);
      setCompareError('Failed to execute POST /api/predict/compare-all. Verify backend is running.');
    } finally {
      setComparing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-44 w-full rounded-3xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SkeletonBlock className="h-56 w-full rounded-2xl" />
          <SkeletonBlock className="h-56 w-full rounded-2xl" />
          <SkeletonBlock className="h-56 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  const activeMetricMeta = METRIC_OPTIONS.find((m) => m.key === selectedMetric)!;
  const chartData = models.map((m) => ({
    key: m.model_key,
    name: m.family,
    value: m[selectedMetric] ?? 0,
    accuracy: m.accuracy ?? 0,
    precision: m.precision ?? 0,
    recall: m.recall ?? 0,
    f1_score: m.f1_score ?? 0,
    roc_auc: m.roc_auc ?? 0,
  }));

  const metricLeader = (() => {
    const valid = models.filter((m) => m[selectedMetric] !== null && m[selectedMetric] !== undefined);
    if (!valid.length) return null;
    return activeMetricMeta.lowerIsBetter
      ? valid.reduce((a, b) => ((a[selectedMetric] as number) <= (b[selectedMetric] as number) ? a : b))
      : valid.reduce((a, b) => ((a[selectedMetric] as number) >= (b[selectedMetric] as number) ? a : b));
  })();

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Preserved Module 02 Authentic Visual Identity Banner */}
      <MultiModelVisual
        badges={
          <>
            <Badge variant="info">CatBoost • XGBoost • LightGBM</Badge>
            <Badge variant={models.some((m) => m.loaded) ? 'success' : 'warning'} dot>
              {models.filter((m) => m.loaded).length}/{models.length || 3} Models Loaded
            </Badge>
          </>
        }
        actions={
          <button
            type="button"
            onClick={() => loadAll(criterion)}
            className="rail-glass inline-flex w-fit items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Centre
          </button>
        }
      />

      {error && (
        <StatusBanner variant="warning" title="Multi-Model Backend Unavailable" description={error} />
      )}

      {/* Three Dedicated Model Cards */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rail-blue dark:text-rail-cyan">
              Held-Out 2024 Test Evaluation (214,247 rows)
            </p>
            <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Multi-Model Intelligence Centre
            </h3>
          </div>
          <Badge variant="info">Same Dataset • Same Split • Same 40 Features</Badge>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {models.map((m) => {
            const isBest = best?.selected_model.model_key === m.model_key;
            const accent = MODEL_COLORS[m.model_key] || '#00D4FF';
            return (
              <div
                key={m.model_key}
                className={`rail-card flex flex-col justify-between p-5 ${
                  isBest ? 'ring-2 ring-rail-cyan/70' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: accent }}
                        />
                        <h4 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          {m.family}
                        </h4>
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {m.version}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {m.model_name}
                      </p>
                    </div>
                    {isBest && (
                      <Badge variant="info">
                        <Award className="mr-1 h-3 w-3 inline" />
                        Selected
                      </Badge>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Badge variant={m.loaded ? 'success' : 'danger'} dot>
                      {m.status}
                    </Badge>
                    <Badge variant={m.validation_status === 'Validation Passed' ? 'info' : 'warning'}>
                      {m.validation_status}
                    </Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">ROC-AUC</p>
                      <p className="font-mono text-base font-bold text-slate-900 dark:text-white">
                        {fmt(m.roc_auc)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">F1-score</p>
                      <p className="font-mono text-base font-bold text-slate-900 dark:text-white">
                        {fmt(m.f1_score)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">Accuracy</p>
                      <p className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                        {fmt(m.accuracy)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">Precision / Recall</p>
                      <p className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                        {fmt(m.precision, 3)} / {fmt(m.recall, 3)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Zap className="h-3 w-3 text-amber-500" />
                    {m.batch_inference_ms_214k !== null
                      ? `${m.batch_inference_ms_214k.toFixed(1)} ms (214k)`
                      : '—'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="h-3 w-3" />
                    {m.trained_at ? `${formatDateTime(m.trained_at)} IST` : '—'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Best Model Selection System */}
      {best && (
        <section className="rail-card border-l-4 border-l-rail-cyan p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rail-blue dark:text-rail-cyan">
                <Award className="h-4 w-4" />
                Automatic Best-Model Selection
              </div>
              <h4 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {best.selected_model.model_name} {best.selected_model.version}
              </h4>
              <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">{best.reason}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <strong>Criterion:</strong> {best.criterion_description} {best.disclaimer}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CRITERION_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => handleCriterionChange(opt.key)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    criterion === opt.key
                      ? 'bg-rail-blue text-white shadow-sm dark:bg-rail-cyan dark:text-rail-navy'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#081529] dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Interactive Performance Comparison Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Interactive Metric Comparison"
          subtitle={
            metricLeader
              ? `Best for ${activeMetricMeta.label}: ${metricLeader.model_name} (${fmt(
                  metricLeader[selectedMetric],
                  activeMetricMeta.lowerIsBetter ? 1 : 4,
                  activeMetricMeta.lowerIsBetter ? ' ms' : ''
                )})`
              : 'Select a metric to compare models'
          }
          action={
            <select
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value as MetricKey)}
              className="rail-input py-1.5 text-xs"
            >
              {METRIC_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          }
        >
          {models.length > 0 ? (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis
                    domain={
                      activeMetricMeta.lowerIsBetter
                        ? [0, 'auto']
                        : [0.75, 1]
                    }
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip />
                  <Bar dataKey="value" name={activeMetricMeta.label} radius={[8, 8, 0, 0]}>
                    {chartData.map((d) => (
                      <Cell key={d.key} fill={MODEL_COLORS[d.key] || '#00D4FF'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={Cpu} title="No Models Available" description="Connect FastAPI backend to load verified metrics." />
          )}
        </ChartCard>

        <ChartCard
          title="All Classification Metrics Overview"
          subtitle="Accuracy, Precision, Recall, F1-score, and ROC-AUC on held-out 2024 test set"
        >
          {models.length > 0 ? (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 12, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0.75, 1]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="accuracy" name="Accuracy" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="precision" name="Precision" fill="#00D4FF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="recall" name="Recall" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="f1_score" name="F1" fill="#22C55E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="roc_auc" name="ROC-AUC" fill="#A78BFA" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={Cpu} title="Metrics Unavailable" description="Backend API is offline." />
          )}
        </ChartCard>
      </div>

      {/* Side-by-Side Confusion Matrices */}
      <ChartCard
        title="Held-Out 2024 Confusion Matrices (All Three Models)"
        subtitle="214,247 unseen journeys — exact counts verified from saved model files"
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {models.map((m) => (
            <div
              key={m.model_key}
              className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-[#081529]"
            >
              <div className="mb-3 flex items-center justify-between">
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {m.family} {m.version}
                </p>
                <span className="font-mono text-[10px] text-slate-500">ROC-AUC {fmt(m.roc_auc)}</span>
              </div>
              {m.confusion_matrix ? (
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-emerald-500/15 p-2.5">
                    <p className="text-[10px] text-emerald-700 dark:text-emerald-300">TN (On Time)</p>
                    <p className="font-mono font-bold text-emerald-800 dark:text-emerald-200">
                      {formatNumber(m.confusion_matrix.true_negative)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-500/15 p-2.5">
                    <p className="text-[10px] text-amber-700 dark:text-amber-300">FP</p>
                    <p className="font-mono font-bold text-amber-800 dark:text-amber-200">
                      {formatNumber(m.confusion_matrix.false_positive)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-500/15 p-2.5">
                    <p className="text-[10px] text-rose-700 dark:text-rose-300">FN</p>
                    <p className="font-mono font-bold text-rose-800 dark:text-rose-200">
                      {formatNumber(m.confusion_matrix.false_negative)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-sky-500/15 p-2.5">
                    <p className="text-[10px] text-sky-700 dark:text-sky-300">TP (Delayed)</p>
                    <p className="font-mono font-bold text-sky-800 dark:text-sky-200">
                      {formatNumber(m.confusion_matrix.true_positive)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">—</p>
              )}
            </div>
          ))}
        </div>
      </ChartCard>

      {/* Interactive COMPARE ALL MODELS Panel */}
      <section className="space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rail-blue dark:text-rail-cyan">
            Live Side-by-Side Inference
          </p>
          <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Compare All Models
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submits the exact same journey input to CatBoost, XGBoost, and LightGBM independently (each using its own preprocessing pipeline).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-6">
            <PredictionForm
              onSubmit={handleCompareSubmit}
              loading={comparing}
              submitLabel="Compare All 3 Models"
            />
          </div>

          <div className="space-y-4 xl:col-span-6">
            {compareError && (
              <StatusBanner variant="warning" title="Comparison Failed" description={compareError} />
            )}

            {compareResult ? (
              <div className="rail-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={compareResult.agreement.unanimous ? 'success' : 'warning'} dot>
                    {compareResult.agreement.unanimous ? 'Unanimous Agreement' : 'Model Disagreement'}
                  </Badge>
                  <span className="font-mono text-[11px] text-slate-500">
                    {formatDateTime(compareResult.timestamp)} IST
                  </span>
                </div>

                <div
                  className={`flex items-start gap-2.5 rounded-xl p-3 text-xs ${
                    compareResult.agreement.disagreement
                      ? 'border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200'
                      : 'border border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                  }`}
                >
                  {compareResult.agreement.disagreement ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div>
                    <p className="font-semibold">{compareResult.agreement.summary}</p>
                    {compareResult.agreement.warning && (
                      <p className="mt-0.5 text-[11px] opacity-90">
                        {compareResult.agreement.warning}
                      </p>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-2 pr-3">Model</th>
                        <th className="py-2 pr-3">Prediction</th>
                        <th className="py-2 pr-3 text-right">Raw Prob.</th>
                        <th className="py-2 text-right">Inference Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {compareResult.results.map((row) => (
                        <tr key={row.model_key}>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {row.model_name}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">{row.version}</p>
                          </td>
                          <td className="py-3 pr-3">
                            {row.available && row.prediction ? (
                              <Badge variant={row.prediction === 'Delayed' ? 'danger' : 'success'}>
                                {row.prediction}
                              </Badge>
                            ) : (
                              <Badge variant="warning">Unavailable</Badge>
                            )}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-100">
                            {row.probability_pct !== null ? `${row.probability_pct.toFixed(2)}%` : '—'}
                          </td>
                          <td className="py-3 text-right font-mono text-slate-500">
                            {row.inference_time_ms !== null ? `${row.inference_time_ms.toFixed(1)} ms` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 dark:bg-[#081529] dark:text-slate-400">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <span>{compareResult.calibration_note}</span>
                </div>
              </div>
            ) : (
              <div className="rail-card p-6">
                <EmptyState
                  icon={Sparkles}
                  title="Ready to Compare All Three Models"
                  description="Submit the journey form to run CatBoost, XGBoost, and LightGBM side-by-side through POST /api/predict/compare-all."
                />
              </div>
            )}

            {/* Prediction Reliability & Calibration Status Section */}
            <div className="rail-card space-y-2 p-5">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Reliability &amp; Calibration Status
                </h4>
                <Badge variant="warning">Uncalibrated</Badge>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                All three models currently return <strong>raw uncalibrated probabilities</strong>{' '}
                (NOT calibrated confidence intervals). Probability calibration, Brier score
                evaluation, and conformal prediction intervals are scheduled for a subsequent phase.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Phase 2: Dedicated Regression Models Section (Strictly Separate from Classification) */}
      <RegressionCentreSection />
    </div>
  );
};

export default ModelPerformance;
