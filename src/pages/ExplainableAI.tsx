import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  FileDown,
  Loader2,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { ExplainableAIVisual } from '../components/modules';
import { PredictionForm } from '../components/forms/PredictionForm';
import { ChartCard } from '../components/charts/ChartCard';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { EmptyState, SkeletonBlock } from '../components/common/EmptyState';
import { useToast } from '../components/common/Toast';
import {
  downloadShapReportPdf,
  explainLocalPrediction,
  fetchXaiComparison,
  fetchXaiGlobal,
  fetchXaiModelsStatus,
  getXaiPlotUrl,
  type XaiComparisonResponse,
  type XaiGlobalResponse,
  type XaiLocalExplainResponse,
  type XaiModelKey,
  type XaiModelsStatusResponse,
  type XaiTask,
} from '../services/xaiApi';
import type { ClassificationRequest } from '../types';
import { formatDateTime } from '../utils/format';

const MODEL_KEYS: Array<{ key: XaiModelKey; label: string }> = [
  { key: 'catboost', label: 'CatBoost' },
  { key: 'xgboost', label: 'XGBoost' },
  { key: 'lightgbm', label: 'LightGBM' },
];

const PLOT_TABS: Array<{
  key: 'summary' | 'beeswarm' | 'importance_bar' | 'dependence' | 'waterfall_sample';
  label: string;
}> = [
  { key: 'summary', label: 'Summary Plot' },
  { key: 'beeswarm', label: 'Beeswarm Plot' },
  { key: 'importance_bar', label: 'Importance Bar' },
  { key: 'dependence', label: 'Dependence Plot' },
  { key: 'waterfall_sample', label: 'Sample Waterfall' },
];

export const ExplainableAI: React.FC = () => {
  const { addToast } = useToast();
  const [task, setTask] = useState<XaiTask>('classification');
  const [modelKey, setModelKey] = useState<XaiModelKey>('catboost');
  const [plotKey, setPlotKey] = useState<
    'summary' | 'beeswarm' | 'importance_bar' | 'dependence' | 'waterfall_sample'
  >('summary');

  const [statusData, setStatusData] = useState<XaiModelsStatusResponse | null>(null);
  const [globalData, setGlobalData] = useState<XaiGlobalResponse | null>(null);
  const [comparison, setComparison] = useState<XaiComparisonResponse | null>(null);
  const [loadingGlobal, setLoadingGlobal] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [localResult, setLocalResult] = useState<XaiLocalExplainResponse | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    fetchXaiModelsStatus()
      .then(setStatusData)
      .catch(() => setStatusData(null));
  }, []);

  useEffect(() => {
    setLoadingGlobal(true);
    setGlobalError(null);
    setLocalResult(null);
    setLocalError(null);
    Promise.all([fetchXaiGlobal(task, modelKey), fetchXaiComparison(task)])
      .then(([g, c]) => {
        setGlobalData(g);
        setComparison(c);
      })
      .catch(() => {
        setGlobalData(null);
        setGlobalError(
          `SHAP global cache for ${modelKey} (${task}) is unavailable. Ensure FastAPI is running and precompute_shap_global.py has completed.`
        );
      })
      .finally(() => setLoadingGlobal(false));
  }, [task, modelKey]);

  const handleExplain = async (payload: ClassificationRequest) => {
    setExplaining(true);
    setLocalError(null);
    try {
      const res = await explainLocalPrediction(task, modelKey, payload);
      setLocalResult(res);
      addToast({
        type: 'success',
        title: 'SHAP Explanation Generated',
        message: `${res.model_name}: additivity error ${res.additivity_error.toExponential(1)}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate SHAP explanation.';
      setLocalError(msg);
      addToast({
        type: 'error',
        title: 'Explanation Failed',
        message: msg,
      });
    } finally {
      setExplaining(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const filename = await downloadShapReportPdf();
      addToast({
        type: 'success',
        title: 'Explainable AI PDF Ready',
        message: `Downloaded ${filename}.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'PDF Export Failed',
        message: err instanceof Error ? err.message : 'Unable to generate SHAP PDF report.',
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const topChartData = (globalData?.feature_importance ?? []).slice(0, 12).map((item) => ({
    feature: item.feature,
    value: item.mean_abs_shap,
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Module 01 Authentic Railway Control Room Visual Identity */}
      <ExplainableAIVisual
        badges={
          <>
            <Badge variant="info">TreeSHAP • 6 Models</Badge>
            <Badge variant={statusData && statusData.ready_count === 6 ? 'success' : 'warning'} dot>
              {statusData
                ? `${statusData.ready_count}/${statusData.total_models} SHAP Caches Ready`
                : 'Connecting /api/xai...'}
            </Badge>
          </>
        }
        actions={
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-rail-cyan px-4 py-2 text-xs font-semibold text-rail-navy shadow-glow transition hover:bg-rail-cyan-light disabled:opacity-60"
          >
            {downloadingPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating XAI PDF...
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" />
                Download Explainable AI Report
              </>
            )}
          </button>
        }
      />

      {/* Non-Causal Transparency Banner */}
      <StatusBanner
        variant="info"
        title="Model Behaviour Explanation — Not Causal Proof"
        description="SHAP (SHapley Additive exPlanations) quantifies how each trained model combined pre-departure features to reach its output. Classification explanations use log-odds (margin) for the Delayed class; regression explanations use minutes of delay. SHAP values do NOT prove physical real-world causation."
      />

      {/* Task Tabs (Strictly Separate Classification vs Regression) + Model Selector */}
      <div className="rail-card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {([
            { id: 'classification', label: 'Classification Explainability (Log-Odds)' },
            { id: 'regression', label: 'Regression Explainability (Minutes)' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTask(tab.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                task === tab.id
                  ? 'bg-rail-blue text-white shadow-sm dark:bg-rail-cyan dark:text-rail-navy'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#081529] dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Model:
          </span>
          {MODEL_KEYS.map((mk) => (
            <button
              key={mk.key}
              type="button"
              onClick={() => setModelKey(mk.key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                modelKey === mk.key
                  ? 'border-rail-cyan bg-rail-blue/10 text-rail-blue dark:bg-rail-cyan/15 dark:text-rail-cyan'
                  : 'border-slate-200 text-slate-600 hover:border-rail-cyan/50 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {mk.label} {task === 'classification' ? 'Classifier' : 'Regressor'}
            </button>
          ))}
        </div>
      </div>

      {/* Global Explainability Section */}
      {loadingGlobal ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkeletonBlock className="h-80 rounded-2xl" />
          <SkeletonBlock className="h-80 rounded-2xl" />
        </div>
      ) : globalError || !globalData ? (
        <StatusBanner
          variant="warning"
          title="Global SHAP Explanation Unavailable"
          description={globalError || 'No cached SHAP explanation found.'}
        />
      ) : (
        <>
          {/* Global Metadata KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rail-card p-4">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Active Explainer</p>
              <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                {globalData.model_name} {globalData.model_version}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">{globalData.explainer_method}</p>
            </div>
            <div className="rail-card p-4">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Output Scale</p>
              <p className="mt-1 font-display text-sm font-bold text-rail-blue dark:text-rail-cyan">
                {globalData.unit}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                Mean base: {globalData.mean_base_value.toFixed(3)} {globalData.unit}
              </p>
            </div>
            <div className="rail-card p-4">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">2024 Held-Out Sample</p>
              <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                n = {globalData.sample_size}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">Deterministic chronological</p>
            </div>
            <div className="rail-card p-4">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Additivity Verified</p>
              <p className="mt-1 inline-flex items-center gap-1 font-display text-sm font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                {globalData.additivity_verified ? 'Exact' : 'Check'}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                max err: {globalData.max_additivity_error.toExponential(1)}
              </p>
            </div>
          </div>

          {/* Global Importance Bar Chart + Real Matplotlib/SHAP Plot Viewer */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <ChartCard
              className="xl:col-span-5"
              title="Global Mean |SHAP| Importance"
              subtitle={`${globalData.model_name} • Top 12 features (${globalData.unit})`}
            >
              <div className="h-[340px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 18, left: 6, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} />
                    <YAxis
                      type="category"
                      dataKey="feature"
                      width={145}
                      tick={{ fontSize: 9.5, fill: '#64748b' }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        backgroundColor: '#071B35',
                        color: '#fff',
                        fontSize: 12,
                        border: 'none',
                      }}
                    />
                    <Bar
                      dataKey="value"
                      name={`mean |SHAP| (${globalData.unit})`}
                      fill={task === 'classification' ? '#145DA0' : '#10B981'}
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              className="xl:col-span-7"
              title="Real SHAP Visualisations"
              subtitle={`Generated directly from ${globalData.model_name} on n=${globalData.sample_size} held-out 2024 journeys`}
            >
              <div className="mb-3 flex flex-wrap gap-1.5">
                {PLOT_TABS.map((pt) => (
                  <button
                    key={pt.key}
                    type="button"
                    onClick={() => setPlotKey(pt.key)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      plotKey === pt.key
                        ? 'border-rail-cyan bg-rail-cyan/15 text-rail-blue dark:text-rail-cyan'
                        : 'border-slate-200 text-slate-600 hover:border-rail-cyan/50 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700">
                <img
                  key={`${task}-${modelKey}-${plotKey}`}
                  src={getXaiPlotUrl(task, modelKey, plotKey)}
                  alt={`${globalData.model_name} ${plotKey}`}
                  className="mx-auto max-h-[360px] w-full object-contain"
                />
              </div>
            </ChartCard>
          </div>

          {/* Within-Task 3-Model Feature Importance Comparison */}
          {comparison?.available && (
            <ChartCard
              title={`Cross-Model Feature Importance Comparison (${task === 'classification' ? 'Classifiers — Log-Odds' : 'Regressors — Minutes'})`}
              subtitle={comparison.note}
            >
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparison.rows}
                    margin={{ top: 8, right: 12, left: -12, bottom: 48 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis
                      dataKey="feature"
                      angle={-28}
                      textAnchor="end"
                      height={70}
                      tick={{ fontSize: 9.5, fill: '#64748b' }}
                    />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        backgroundColor: '#071B35',
                        color: '#fff',
                        fontSize: 12,
                        border: 'none',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="catboost" name="CatBoost" fill="#145DA0" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="xgboost" name="XGBoost" fill="#00B4D8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="lightgbm" name="LightGBM" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          )}
        </>
      )}

      {/* Local Individual Prediction Explanation Section */}
      <section className="space-y-4 border-t-2 border-dashed border-slate-200 pt-8 dark:border-slate-800">
        <div>
          <Badge variant="info">
            POST /api/xai/{task}/explain
          </Badge>
          <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
            Individual Prediction Explanation ({modelKey.toUpperCase()} {task === 'classification' ? 'Classifier' : 'Regressor'})
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Submit any journey to compute exact local TreeSHAP contributions, baseline-to-output additivity, and a live waterfall plot.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-6">
            <PredictionForm
              onSubmit={handleExplain}
              loading={explaining}
              submitLabel={`Explain ${modelKey.toUpperCase()} ${task === 'classification' ? 'Classification' : 'Regression'}`}
            />
          </div>

          <div className="space-y-4 xl:col-span-6">
            {localError && (
              <StatusBanner variant="warning" title="Local SHAP Failed" description={localError} />
            )}

            {localResult ? (
              <div className="rail-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={localResult.additivity_verified ? 'success' : 'warning'} dot>
                      {localResult.model_name} {localResult.model_version}
                    </Badge>
                    <Badge variant="neutral">
                      Additivity err: {localResult.additivity_error.toExponential(1)}
                    </Badge>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    {formatDateTime(localResult.timestamp)} IST
                  </span>
                </div>

                {/* Output Summary */}
                <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Baseline</p>
                    <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {task === 'classification'
                        ? `${localResult.base_value.toFixed(3)}`
                        : `${localResult.baseline_delay_minutes?.toFixed(1)}m`}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Sum(SHAP)</p>
                    <p className="font-mono text-sm font-bold text-rail-blue dark:text-rail-cyan">
                      {localResult.shap_sum >= 0 ? '+' : ''}
                      {localResult.shap_sum.toFixed(3)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Final Output</p>
                    <p className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      {task === 'classification'
                        ? `${localResult.final_probability_pct?.toFixed(1)}% (${localResult.predicted_class})`
                        : `${localResult.predicted_delay_minutes?.toFixed(1)} min`}
                    </p>
                  </div>
                </div>

                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-[#081529] dark:text-slate-300">
                  {localResult.summary}
                </p>

                {/* Live Waterfall Plot */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700">
                  <img
                    src={localResult.waterfall_plot_data_uri}
                    alt="SHAP Waterfall Explanation"
                    className="mx-auto w-full object-contain"
                  />
                </div>

                {/* Positive vs Negative Contributors */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-rose-200/70 bg-rose-50/50 p-3 dark:border-rose-900/50 dark:bg-rose-950/20">
                    <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                      <TrendingUp className="h-3.5 w-3.5" /> Increases Delay Output
                    </p>
                    <ul className="space-y-1 text-[11px]">
                      {localResult.positive_contributors.slice(0, 4).map((c) => (
                        <li key={c.feature} className="flex justify-between gap-2">
                          <span className="truncate">{c.feature}</span>
                          <span className="font-mono font-semibold text-rose-600">
                            +{c.shap_value.toFixed(3)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                    <p className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      <TrendingDown className="h-3.5 w-3.5" /> Decreases Delay Output
                    </p>
                    <ul className="space-y-1 text-[11px]">
                      {localResult.negative_contributors.slice(0, 4).map((c) => (
                        <li key={c.feature} className="flex justify-between gap-2">
                          <span className="truncate">{c.feature}</span>
                          <span className="font-mono font-semibold text-emerald-600">
                            {c.shap_value.toFixed(3)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-2.5 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{localResult.disclaimer}</span>
                </div>
              </div>
            ) : (
              <div className="rail-card p-6">
                <EmptyState
                  icon={Sparkles}
                  title="Ready for Live TreeSHAP Explanation"
                  description="Submit a journey on the left to compute exact local SHAP values and render a waterfall breakdown."
                />
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default ExplainableAI;
