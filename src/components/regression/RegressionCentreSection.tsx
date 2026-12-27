import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Clock, Cpu, Download, FileDown, Gauge, Loader2, Trophy, Zap } from 'lucide-react';
import {
  downloadRegressionAnalysisPdf,
  fetchRegressionComparison,
  type RegressionComparisonResponse,
  type RegressionModelEntry,
} from '../../services/regressionApi';
import { ChartCard } from '../charts/ChartCard';
import { Badge } from '../common/Badge';
import { StatusBanner } from '../common/StatusBanner';
import { EmptyState, SkeletonBlock } from '../common/EmptyState';
import { useToast } from '../common/Toast';
import { formatDateTime } from '../../utils/format';

export const RegressionCentreSection: React.FC = () => {
  const { addToast } = useToast();
  const [data, setData] = useState<RegressionComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportMessage, setExportMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [diagKey, setDiagKey] = useState<'catboost' | 'xgboost' | 'lightgbm'>('catboost');

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    setExportMessage(null);
    try {
      const filename = await downloadRegressionAnalysisPdf();
      setExportMessage({ type: 'success', text: `Downloaded ${filename}` });
      addToast({
        type: 'success',
        title: 'PDF Report Ready',
        message: `${filename} has been generated and downloaded.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate regression analysis PDF report.';
      setExportMessage({ type: 'error', text: msg });
      addToast({
        type: 'error',
        title: 'PDF Export Failed',
        message: msg,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchRegressionComparison()
      .then((res) => {
        setData(res);
        if (
          res.best_model_key === 'catboost' ||
          res.best_model_key === 'xgboost' ||
          res.best_model_key === 'lightgbm'
        ) {
          setDiagKey(res.best_model_key);
        }
        setError(null);
      })
      .catch(() => {
        setError('Unable to reach GET /api/regression/models/comparison.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <section className="space-y-4 border-t border-slate-200 pt-8 dark:border-slate-800">
        <SkeletonBlock className="h-24 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <SkeletonBlock className="h-52 rounded-2xl" />
          <SkeletonBlock className="h-52 rounded-2xl" />
          <SkeletonBlock className="h-52 rounded-2xl" />
        </div>
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="space-y-4 border-t border-slate-200 pt-8 dark:border-slate-800">
        <StatusBanner
          variant="warning"
          title="Regression Intelligence Offline"
          description={error || 'No regression metrics available yet.'}
        />
      </section>
    );
  }

  const loadedModels = data.models.filter((m) => m.loaded && m.rmse !== null);
  const selectedModel: RegressionModelEntry | undefined =
    data.models.find((m) => m.model_key === diagKey) ?? loadedModels[0];

  const errorChartData = loadedModels.map((m) => ({
    model: m.display_name.replace(' Regressor', ''),
    MAE: m.mae ?? 0,
    RMSE: m.rmse ?? 0,
    MedianAE: m.median_ae ?? 0,
  }));

  const r2ChartData = loadedModels.map((m) => ({
    model: m.display_name.replace(' Regressor', ''),
    R2: m.r2 ?? 0,
  }));

  return (
    <section
      id="regression-centre"
      className="space-y-6 border-t-2 border-dashed border-slate-200 pt-8 dark:border-slate-800"
    >
      {/* Section Header — Strictly separated from Classification metrics */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info">PHASE 2 • REGRESSION</Badge>
            <Badge variant={data.available ? 'success' : 'warning'} dot>
              {data.available ? `${loadedModels.length}/3 Regressors Loaded` : 'Unavailable'}
            </Badge>
          </div>
          <h3 className="mt-2 font-display text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
            Delay Duration Regression Models (Minutes)
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Predicts continuous delay duration in minutes ({data.test_split}). Kept strictly separate from classification accuracy, F1, and ROC-AUC.
          </p>
        </div>

        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleExportPdf}
            className="rail-btn-primary whitespace-nowrap text-xs sm:text-sm"
            aria-label="Export Regression Analysis PDF"
          >
            {exportingPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating PDF Report...
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" />
                Export Regression Analysis PDF
              </>
            )}
          </button>
          {exportMessage && (
            <p
              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                exportMessage.type === 'success'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {exportMessage.type === 'success' && <Download className="h-3 w-3" />}
              {exportMessage.text}
            </p>
          )}
        </div>
      </div>

      {!data.available ? (
        <div className="rail-card p-6">
          <EmptyState
            icon={Gauge}
            title="Regression Models Not Loaded Yet"
            description="Train the regressors with python backend/scripts/train_regressors.py and restart FastAPI."
          />
        </div>
      ) : (
        <>
          {/* Three Regressor Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {data.models.map((m) => {
              const isBest = data.best_model_key === m.model_key;
              return (
                <div
                  key={m.model_key}
                  className={`rail-card flex flex-col justify-between p-5 ${
                    isBest ? 'ring-2 ring-rail-cyan/60' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rail-blue/10 text-rail-blue dark:bg-rail-cyan/15 dark:text-rail-cyan">
                          <Cpu className="h-4.5 w-4.5" />
                        </div>
                        <div>
                          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                            {m.display_name}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {m.version} • Target: {m.target_column} ({m.unit})
                          </p>
                        </div>
                      </div>
                      <Badge variant={m.loaded ? 'success' : 'warning'} dot>
                        {m.status}
                      </Badge>
                    </div>

                    {isBest && (
                      <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-800 dark:bg-cyan-950/50 dark:text-cyan-300">
                        <Trophy className="h-3 w-3" /> Balanced Criterion Leader
                      </div>
                    )}

                    <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                        <p className="text-[10px] text-slate-500">MAE (min)</p>
                        <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                          {m.mae !== null ? `${m.mae.toFixed(2)}` : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                        <p className="text-[10px] text-slate-500">RMSE (min)</p>
                        <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                          {m.rmse !== null ? `${m.rmse.toFixed(2)}` : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                        <p className="text-[10px] text-slate-500">R² Score</p>
                        <p className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {m.r2 !== null ? m.r2.toFixed(4) : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-[#081529]">
                        <p className="text-[10px] text-slate-500">Median AE (min)</p>
                        <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                          {m.median_ae !== null ? `${m.median_ae.toFixed(2)}` : '—'}
                        </p>
                      </div>
                    </div>

                    {m.within_30m_pct !== null && (
                      <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                        Within ±15m: <strong>{m.within_15m_pct}%</strong> • ±30m:{' '}
                        <strong>{m.within_30m_pct}%</strong> • ±60m:{' '}
                        <strong>{m.within_60m_pct}%</strong>
                      </p>
                    )}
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

          {/* Balanced Selection Rationale & Metric Explanations */}
          {data.best_selection_reason && (
            <div className="rail-card border-l-4 border-l-emerald-500 p-4 text-xs">
              <p className="font-semibold text-slate-900 dark:text-white">
                Balanced Selection Summary
              </p>
              <p className="mt-1 text-slate-600 dark:text-slate-300">
                {data.best_selection_reason}
              </p>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Lower <strong>MAE</strong>, <strong>RMSE</strong>, and <strong>Median AE</strong> indicate smaller error in minutes. Higher <strong>R²</strong> indicates more variance explained (negative R² is possible on poor fits).
              </p>
            </div>
          )}

          {/* Performance Comparison Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <ChartCard
              className="lg:col-span-7"
              title="Error Metrics Comparison (Minutes — Lower Is Better)"
              subtitle="Held-out 2024 MAE, RMSE, and Median Absolute Error"
            >
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={errorChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="model" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748b' }} unit="m" />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="MAE" fill="#00B4D8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="RMSE" fill="#145DA0" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="MedianAE" name="Median AE" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            <ChartCard
              className="lg:col-span-5"
              title="R² Variance Explained (Higher Is Better)"
              subtitle="Held-out 2024 coefficient of determination"
            >
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={r2ChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                    <XAxis dataKey="model" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis domain={[0, 1]} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }}
                    />
                    <Bar dataKey="R2" name="R² Score" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          {/* Diagnostics Selector + Actual vs Predicted Scatter + Residual Histogram */}
          {selectedModel?.diagnostics && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Residual &amp; Actual-vs-Predicted Diagnostics (Held-Out 2024 Sample)
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {loadedModels.map((m) => (
                    <button
                      key={m.model_key}
                      type="button"
                      onClick={() => setDiagKey(m.model_key)}
                      className={`rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                        diagKey === m.model_key
                          ? 'border-rail-cyan bg-rail-blue/10 text-rail-blue dark:bg-rail-cyan/15 dark:text-rail-cyan'
                          : 'border-slate-200 text-slate-600 hover:border-rail-cyan/50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {m.display_name.replace(' Regressor', '')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <ChartCard
                  title={`Actual vs Predicted Delay — ${selectedModel.display_name}`}
                  subtitle="180 evenly sampled real held-out 2024 test journeys (minutes)"
                >
                  <div className="h-[270px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 10, right: 16, left: -12, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                        <XAxis type="number" dataKey="actual" name="Actual" unit="m" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis type="number" dataKey="predicted" name="Predicted" unit="m" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <Tooltip
                          cursor={{ strokeDasharray: '3 3' }}
                          contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }}
                        />
                        <Scatter
                          name="Test Sample"
                          data={selectedModel.diagnostics.actual_vs_predicted_sample}
                          fill="#00B4D8"
                          fillOpacity={0.75}
                        />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>

                <ChartCard
                  title={`Residual Distribution — ${selectedModel.display_name}`}
                  subtitle={`Actual − Predicted (mean ${selectedModel.diagnostics.residual_stats.mean}m, std ${selectedModel.diagnostics.residual_stats.std}m)`}
                >
                  <div className="h-[270px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={selectedModel.diagnostics.residual_histogram}
                        margin={{ top: 10, right: 12, left: -12, bottom: 28 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                        <XAxis
                          dataKey="bin"
                          angle={-30}
                          textAnchor="end"
                          height={50}
                          tick={{ fontSize: 9, fill: '#64748b' }}
                        />
                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                        <ReferenceLine x="-10 to 0m" stroke="#10B981" strokeDasharray="4 4" />
                        <Tooltip
                          formatter={(val: number) => `${val}%`}
                          contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }}
                        />
                        <Bar dataKey="pct" name="Share (%)" fill="#145DA0" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ChartCard>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
