import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { ArrowRight, FileDown, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { ReliabilityVisual } from '../components/modules';
import { PredictionForm } from '../components/forms/PredictionForm';
import { ChartCard } from '../components/charts/ChartCard';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { EmptyState, SkeletonBlock } from '../components/common/EmptyState';
import { useToast } from '../components/common/Toast';
import {
  downloadReliabilityPdf,
  fetchReliabilitySummary,
  getReliabilityPlotUrl,
  predictCalibratedClassification,
  predictConformalRegression,
  type CalibratedPredResult,
  type ConformalPredResult,
  type RelModelKey,
  type RelSummaryResponse,
} from '../services/reliabilityApi';
import type { ClassificationRequest } from '../types';

const MODEL_KEYS: Array<{ key: RelModelKey; label: string }> = [
  { key: 'catboost', label: 'CatBoost' },
  { key: 'xgboost', label: 'XGBoost' },
  { key: 'lightgbm', label: 'LightGBM' },
];

export const ReliabilityCentre: React.FC = () => {
  const { addToast } = useToast();
  const [tab, setTab] = useState<'classification' | 'regression'>('classification');
  const [modelKey, setModelKey] = useState<RelModelKey>('catboost');
  const [coverage, setCoverage] = useState<0.8 | 0.9 | 0.95>(0.9);
  const [summary, setSummary] = useState<RelSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [clfPred, setClfPred] = useState<CalibratedPredResult | null>(null);
  const [regPred, setRegPred] = useState<ConformalPredResult | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetchReliabilitySummary()
      .then((res) => {
        setSummary(res);
        setError(null);
      })
      .catch(() => setError('Unable to reach /api/reliability/summary.'))
      .finally(() => setLoading(false));
  }, []);

  const handlePredict = async (payload: ClassificationRequest) => {
    setSubmitting(true);
    try {
      if (tab === 'classification') {
        const res = await predictCalibratedClassification(modelKey, payload);
        setClfPred(res);
        addToast({
          type: 'success',
          title: 'Calibrated Probability Computed',
          message: `Raw ${res.raw_probability_pct}% → Calibrated ${res.calibrated_probability_pct}%`,
        });
      } else {
        const res = await predictConformalRegression(modelKey, coverage, payload);
        setRegPred(res);
        addToast({
          type: 'success',
          title: 'Conformal Interval Computed',
          message: res.prediction_interval
            ? `${Math.round(coverage * 100)}% PI: ${res.prediction_interval.lower}–${res.prediction_interval.upper} min`
            : 'Interval unavailable',
        });
      }
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Reliability Request Failed',
        message: err instanceof Error ? err.message : 'Unable to compute prediction.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const fn = await downloadReliabilityPdf();
      addToast({ type: 'success', title: 'Reliability PDF Ready', message: `Downloaded ${fn}.` });
    } catch {
      addToast({ type: 'error', title: 'PDF Export Failed', message: 'Unable to generate PDF report.' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const activeClf = summary?.classification.models.find((m) => m.model_key === modelKey);
  const activeReg = summary?.regression.models.find((m) => m.model_key === modelKey);

  return (
    <div className="space-y-6 animate-fade-in">
      <ReliabilityVisual
        badges={
          <>
            <Badge variant="info">Platt Calibration + Split Conformal</Badge>
            <Badge
              variant={summary && summary.status.ready_count === 6 ? 'success' : 'warning'}
              dot
            >
              {summary
                ? `${summary.status.ready_count}/6 Models Calibrated / Quantified`
                : 'Connecting /api/reliability...'}
            </Badge>
          </>
        }
        actions={
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-rail-cyan px-4 py-2 text-xs font-semibold text-rail-navy shadow-glow transition hover:bg-rail-cyan-light disabled:opacity-60"
          >
            {downloadingPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Generating PDF...
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" /> Download Prediction Reliability Report
              </>
            )}
          </button>
        }
      />

      <StatusBanner
        variant="info"
        title="Raw Probability ≠ Calibrated Probability ≠ Guarantee of Correctness"
        description="Calibrators and split conformal quantiles were fitted strictly on 60,000 unseen 2023 journeys (never used in base training or early stopping) and evaluated once on all 214,247 held-out 2024 journeys. SHAP values explain model behaviour, NOT prediction uncertainty."
      />

      {/* Tabs + Model Selector */}
      <div className="rail-card flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('classification')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'classification'
                ? 'bg-rail-blue text-white dark:bg-rail-cyan dark:text-rail-navy'
                : 'bg-slate-100 text-slate-600 dark:bg-[#081529] dark:text-slate-300'
            }`}
          >
            Classification Reliability
          </button>
          <button
            type="button"
            onClick={() => setTab('regression')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === 'regression'
                ? 'bg-rail-blue text-white dark:bg-rail-cyan dark:text-rail-navy'
                : 'bg-slate-100 text-slate-600 dark:bg-[#081529] dark:text-slate-300'
            }`}
          >
            Regression Uncertainty
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MODEL_KEYS.map((mk) => (
            <button
              key={mk.key}
              type="button"
              onClick={() => setModelKey(mk.key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                modelKey === mk.key
                  ? 'border-rail-cyan bg-rail-blue/10 text-rail-blue dark:bg-rail-cyan/15 dark:text-rail-cyan'
                  : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {mk.label} {tab === 'classification' ? 'Classifier' : 'Regressor'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <SkeletonBlock className="h-64 w-full rounded-2xl" />
      ) : error || !summary ? (
        <StatusBanner variant="warning" title="Reliability Data Unavailable" description={error || 'Missing metadata.'} />
      ) : tab === 'classification' ? (
        <>
          {/* Classification Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {summary.classification.models.map((m) => (
              <div key={m.model_key} className={`rail-card p-5 ${m.model_key === modelKey ? 'ring-2 ring-rail-cyan/60' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{m.display_name}</h3>
                    <p className="text-[11px] text-slate-500">{m.version} • {m.selected_method}</p>
                  </div>
                  <Badge variant="success" dot>Calibrated</Badge>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Brier (Raw → Cal)</p>
                    <p className="font-mono font-bold text-slate-900 dark:text-white">
                      {m.raw_metrics.brier_score.toFixed(4)} → <span className="text-emerald-600">{m.calibrated_metrics.brier_score.toFixed(4)}</span>
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">ECE (Raw → Cal)</p>
                    <p className="font-mono font-bold text-slate-900 dark:text-white">
                      {m.raw_metrics.ece.toFixed(4)} → <span className="text-emerald-600">{m.calibrated_metrics.ece.toFixed(4)}</span>
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Log Loss (Cal)</p>
                    <p className="font-mono font-bold text-slate-900 dark:text-white">{m.calibrated_metrics.log_loss.toFixed(4)}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">ROC-AUC</p>
                    <p className="font-mono font-bold text-rail-blue dark:text-rail-cyan">{m.calibrated_metrics.roc_auc.toFixed(4)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {activeClf && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <ChartCard title={`Reliability Diagram — ${activeClf.display_name}`} subtitle="Predicted probability vs observed positive rate (2024 test, 10 bins)">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700">
                  <img src={getReliabilityPlotUrl(`clf_${activeClf.model_key}_reliability.png`)} alt="Reliability Diagram" className="mx-auto w-full object-contain" />
                </div>
              </ChartCard>
              <ChartCard title={`Probability Distribution — ${activeClf.display_name}`} subtitle="Raw vs Platt-calibrated probability histogram">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700">
                  <img src={getReliabilityPlotUrl(`clf_${activeClf.model_key}_prob_dist.png`)} alt="Probability Distribution" className="mx-auto w-full object-contain" />
                </div>
              </ChartCard>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Regression Conformal Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {summary.regression.models.map((m) => {
              const ev = m.coverage_evaluation[String(Math.round(coverage * 100))];
              return (
                <div key={m.model_key} className={`rail-card p-5 ${m.model_key === modelKey ? 'ring-2 ring-rail-cyan/60' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{m.display_name}</h3>
                      <p className="text-[11px] text-slate-500">{m.version} • Split Conformal</p>
                    </div>
                    <Badge variant="success" dot>{Math.round(coverage * 100)}% Target</Badge>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                      <p className="text-[10px] text-slate-500">Empirical Cov. (2024)</p>
                      <p className="font-mono text-sm font-bold text-emerald-600">{ev.empirical_coverage_pct}%</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                      <p className="text-[10px] text-slate-500">Quantile (±q̂)</p>
                      <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">±{ev.q_hat_minutes.toFixed(1)}m</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                      <p className="text-[10px] text-slate-500">Mean Width</p>
                      <p className="font-mono font-bold text-slate-900 dark:text-white">{ev.mean_interval_width_min.toFixed(1)} min</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                      <p className="text-[10px] text-slate-500">MAE / RMSE</p>
                      <p className="font-mono font-bold text-rail-blue dark:text-rail-cyan">{m.mae.toFixed(1)} / {m.rmse.toFixed(1)}m</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {activeReg && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <ChartCard title={`90% Conformal Intervals — ${activeReg.display_name}`} subtitle="60 sampled held-out 2024 journeys (actual vs predicted band)">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700">
                  <img src={getReliabilityPlotUrl(`reg_${activeReg.model_key}_intervals90.png`)} alt="90% Conformal Intervals" className="mx-auto w-full object-contain" />
                </div>
              </ChartCard>
              <ChartCard title="Coverage vs Interval Width Comparison" subtitle="Held-out 2024 across 80%, 90%, and 95% targets">
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={summary.regression.models.map((m) => ({
                        model: m.display_name.replace(' Regressor', ''),
                        Width80: m.coverage_evaluation['80'].mean_interval_width_min,
                        Width90: m.coverage_evaluation['90'].mean_interval_width_min,
                        Width95: m.coverage_evaluation['95'].mean_interval_width_min,
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                      <XAxis dataKey="model" tick={{ fontSize: 11, fill: '#64748b' }} />
                      <YAxis unit="m" tick={{ fontSize: 10, fill: '#64748b' }} />
                      <Tooltip contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="Width80" name="80% Width (m)" fill="#00B4D8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Width90" name="90% Width (m)" fill="#145DA0" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Width95" name="95% Width (m)" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartCard>
            </div>
          )}
        </>
      )}

      {/* Live Unified Reliability Prediction Calculator */}
      <section className="space-y-4 border-t-2 border-dashed border-slate-200 pt-8 dark:border-slate-800">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Badge variant="info">
              {tab === 'classification' ? 'POST /api/reliability/classification/predict' : 'POST /api/reliability/regression/predict'}
            </Badge>
            <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white">
              Live {tab === 'classification' ? 'Calibrated Probability' : 'Conformal Prediction Interval'} Calculator
            </h3>
          </div>
          {tab === 'regression' && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500">Coverage:</span>
              {([0.8, 0.9, 0.95] as const).map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setCoverage(lv)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                    coverage === lv
                      ? 'border-rail-cyan bg-rail-cyan/15 text-rail-blue dark:text-rail-cyan'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {Math.round(lv * 100)}%
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-6">
            <PredictionForm
              onSubmit={handlePredict}
              loading={submitting}
              submitLabel={tab === 'classification' ? `Compute Calibrated ${modelKey.toUpperCase()}` : `Compute ${Math.round(coverage * 100)}% Interval`}
            />
          </div>

          <div className="xl:col-span-6">
            {tab === 'classification' && clfPred ? (
              <div className="rail-card space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <Badge variant="success" dot>{clfPred.reliability_label}</Badge>
                  <span className="font-mono text-[11px] text-slate-500">{clfPred.timestamp_ist} IST</span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Raw Prob</p>
                    <p className="font-mono text-lg font-bold text-amber-600">{clfPred.raw_probability_pct}%</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Calibrated Prob</p>
                    <p className="font-mono text-lg font-bold text-emerald-600">{clfPred.calibrated_probability_pct}%</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Outcome</p>
                    <p className="font-display text-base font-bold text-slate-900 dark:text-white">{clfPred.prediction}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{clfPred.disclaimer}</p>
                <Link to="/explainability" className="rail-btn-secondary inline-flex text-xs">
                  <Sparkles className="h-3.5 w-3.5" /> Inspect Base Model SHAP Explanation <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : tab === 'regression' && regPred ? (
              <div className="rail-card space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <Badge variant="success" dot>{regPred.reliability_label}</Badge>
                  <span className="font-mono text-[11px] text-slate-500">{regPred.timestamp_ist} IST</span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Lower ({Math.round((regPred.prediction_interval?.coverage_level ?? 0.9) * 100)}%)</p>
                    <p className="font-mono text-lg font-bold text-slate-900 dark:text-white">{regPred.prediction_interval?.lower}m</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Point Estimate</p>
                    <p className="font-mono text-lg font-bold text-rail-blue dark:text-rail-cyan">{regPred.predicted_delay_minutes}m</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#081529]">
                    <p className="text-[10px] text-slate-500">Upper</p>
                    <p className="font-mono text-lg font-bold text-slate-900 dark:text-white">{regPred.prediction_interval?.upper}m</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Interval width: <strong>{regPred.prediction_interval?.width} min</strong> • 2024 empirical coverage:{' '}
                  <strong>{regPred.prediction_interval?.empirical_coverage_2024_pct}%</strong>. {regPred.disclaimer}
                </p>
                <Link to="/explainability" className="rail-btn-secondary inline-flex text-xs">
                  <Sparkles className="h-3.5 w-3.5" /> Inspect Base Model SHAP Explanation <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="rail-card p-6">
                <EmptyState
                  icon={ShieldCheck}
                  title="Ready for Reliability Estimation"
                  description="Submit a journey to inspect calibrated probability or finite-sample split conformal prediction intervals."
                />
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default ReliabilityCentre;
