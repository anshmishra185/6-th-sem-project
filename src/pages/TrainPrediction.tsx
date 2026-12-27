import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Info,
  Lightbulb,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PredictionForm } from '../components/forms/PredictionForm';
import { DelayForecastVisual } from '../components/modules';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { EmptyState } from '../components/common/EmptyState';
import { useToast } from '../components/common/Toast';
import {
  getIllustrativeCompletePreview,
} from '../services/intelligenceService';
import {
  type ClassificationModelKey,
  predictClassification,
} from '../services/predictionService';
import type {
  ClassificationRequest,
  ClassificationResponse,
  DurationResponse,
} from '../types';
import { RAILWAY_PHOTOS } from '../utils/media';
import { formatDateTime, formatMinutesToHours } from '../utils/format';
import { getTodayIstIso } from '../utils/datetime';

export const TrainPrediction: React.FC = () => {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState<ClassificationModelKey>('catboost');
  const [result, setResult] = useState<ClassificationResponse | null>(null);
  const [stage2Duration, setStage2Duration] = useState<DurationResponse | null>(null);
  const [lastInput, setLastInput] = useState<ClassificationRequest | null>(null);
  const [backendError, setBackendError] = useState<string | null>(null);

  const handleSubmit = async (values: ClassificationRequest) => {
    setLoading(true);
    setBackendError(null);
    setLastInput(values);

    // Call selected real trained classifier (CatBoost, XGBoost, LightGBM, or Best)
    const modelLabel =
      selectedModel === 'best'
        ? 'Best Validated Model'
        : selectedModel === 'xgboost'
          ? 'XGBoost'
          : selectedModel === 'lightgbm'
            ? 'LightGBM'
            : 'CatBoost';
    const res = await predictClassification(values, selectedModel);
    setLoading(false);

    if (res.data) {
      setResult(res.data);
      setStage2Duration(null);
      addToast({
        type: 'success',
        title: `${modelLabel} Classification Complete`,
        message: `Train ${res.data.train_number}: ${res.data.prediction} (${res.data.delay_probability}% raw probability)`,
      });
    } else {
      setResult(null);
      setStage2Duration(null);
      setBackendError(res.error);
      addToast({
        type: 'warning',
        title: 'Classification Service Unavailable',
        message: `No random prediction was generated. Check FastAPI ${modelLabel} model status.`,
      });
    }
  };

  const handlePreviewLayout = () => {
    const todayIst = getTodayIstIso();
    const sampleInput: ClassificationRequest = lastInput ?? {
      departure_date: todayIst,
      train_number: '12952',
      origin_station: 'NDLS',
      destination_station: 'MMCT',
      departure_hour: 16,
      distance_km: 1384,
      scheduled_stops: 7,
      day_of_week: 'Friday',
      month: Number(todayIst.slice(5, 7)),
      zone: 'WR',
      incoming_rake_status: 'Delayed (30-60m)',
      incoming_rake_delay_min: 35,
      season: 'Winter',
    };
    const preview = getIllustrativeCompletePreview(sampleInput);
    setResult(preview.classification);
    setStage2Duration(preview.duration);
    setLastInput(sampleInput);
  };

  const isDelayed = result?.prediction === 'Delayed';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Module 03 Authentic Vande Bharat Express Visual Identity */}
      <DelayForecastVisual
        badges={
          <>
            <Badge variant="info">Two-Stage Pipeline</Badge>
            <Badge variant="success">POST /api/predict/complete</Badge>
          </>
        }
      />

      {backendError && (
        <StatusBanner
          variant="warning"
          title="Classification Endpoint Unavailable — No Fake Prediction Generated"
          description={backendError}
          actionLabel="Preview UI Layout"
          onAction={handlePreviewLayout}
        />
      )}

      <div className="relative overflow-hidden rounded-3xl p-1 sm:p-2">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.09] dark:opacity-[0.14]"
          style={{ backgroundImage: `url(${RAILWAY_PHOTOS.indianTracks.url})` }}
          aria-hidden="true"
        />
        <div className="relative z-10 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-7">
          {/* Model Selector (CatBoost | XGBoost | LightGBM) — preserves existing design */}
          <div className="rail-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Classification Model
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Choose any of the three trained classifiers loaded in FastAPI.
              </p>
            </div>
            <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-[#081529]">
              {(
                [
                  ['best', 'Best Validated'],
                  ['catboost', 'CatBoost v1.0'],
                  ['xgboost', 'XGBoost v1.0'],
                  ['lightgbm', 'LightGBM v1.0'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedModel(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    selectedModel === key
                      ? 'bg-rail-blue text-white shadow-sm dark:bg-rail-cyan dark:text-rail-navy'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <PredictionForm
            onSubmit={handleSubmit}
            loading={loading}
            submitLabel={`Predict Delay (${
              selectedModel === 'best'
                ? 'Best Validated'
                : selectedModel === 'xgboost'
                  ? 'XGBoost'
                  : selectedModel === 'lightgbm'
                    ? 'LightGBM'
                    : 'CatBoost'
            })`}
          />
        </div>

        <div className="space-y-5 xl:col-span-5">
          {result ? (
            <div
              className={`rail-card overflow-hidden border-2 ${
                result.source === 'demo'
                  ? 'border-indigo-300 dark:border-indigo-700'
                  : isDelayed
                    ? 'border-rose-300 dark:border-rose-800'
                    : 'border-emerald-300 dark:border-emerald-800'
              }`}
            >
              {/* Result header */}
              <div
                className={`p-5 ${
                  result.source === 'demo'
                    ? 'bg-indigo-50/90 dark:bg-indigo-950/35'
                    : isDelayed
                      ? 'bg-rose-50/90 dark:bg-rose-950/35'
                      : 'bg-emerald-50/90 dark:bg-emerald-950/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={result.source === 'demo' ? 'demo' : 'success'} dot>
                    {result.source === 'demo'
                      ? 'ILLUSTRATIVE PLACEHOLDER — NOT ML OUTPUT'
                      : 'LIVE FASTAPI ML PREDICTION'}
                  </Badge>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {result.prediction_id}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-4">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white ${
                      isDelayed ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                  >
                    {isDelayed ? (
                      <AlertTriangle className="h-7 w-7" />
                    ) : (
                      <CheckCircle2 className="h-7 w-7" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Train {result.train_number} Outcome
                    </p>
                    <h3
                      className={`font-display text-3xl font-extrabold ${
                        isDelayed
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {result.prediction}
                    </h3>
                  </div>
                </div>
              </div>

              {/* Probability & Confidence */}
              <div className="space-y-5 p-5">
                <div>
                  <div className="mb-1.5 flex items-end justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Delay Probability
                    </span>
                    <span className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                      {result.delay_probability}%
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        result.delay_probability >= 60
                          ? 'bg-rose-500'
                          : result.delay_probability >= 35
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, result.delay_probability))}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {result.is_calibrated_probability
                      ? 'Calibrated class probability returned by the backend model.'
                      : 'Raw / uncalibrated score or placeholder — do not interpret as calibrated real-world frequency.'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-900/50">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <Info className="h-3.5 w-3.5 text-rail-cyan" />
                      Model Confidence Tier
                    </span>
                    <Badge
                      variant={
                        result.confidence_level === 'High'
                          ? 'success'
                          : result.confidence_level === 'Moderate'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {result.confidence_level}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {result.confidence_note}
                  </p>
                </div>

                {/* Contributing features */}
                {result.contributing_features && result.contributing_features.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Contributing Features ({result.source === 'demo' ? 'Illustrative' : 'Explainability'})
                    </h4>
                    <div className="h-[175px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={result.contributing_features}
                          layout="vertical"
                          margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                          <XAxis type="number" tick={{ fontSize: 10, fill: '#64748b' }} />
                          <YAxis
                            type="category"
                            dataKey="feature"
                            width={125}
                            tick={{ fontSize: 10, fill: '#64748b' }}
                          />
                          <Tooltip
                            contentStyle={{
                              borderRadius: 10,
                              backgroundColor: '#071B35',
                              color: '#fff',
                              fontSize: 11,
                              border: 'none',
                            }}
                          />
                          <Bar dataKey="impact" name="Relative Impact" radius={[0, 6, 6, 0]}>
                            {result.contributing_features.map((f) => (
                              <Cell
                                key={f.feature}
                                fill={f.direction === 'increases_risk' ? '#EF4444' : '#10B981'}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 space-y-1">
                      {result.contributing_features.map((f) => (
                        <div
                          key={f.feature}
                          className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400"
                        >
                          <span className="flex items-center gap-1.5">
                            {f.direction === 'increases_risk' ? (
                              <TrendingUp className="h-3 w-3 text-rose-500" />
                            ) : (
                              <TrendingDown className="h-3 w-3 text-emerald-500" />
                            )}
                            {f.feature} {f.value ? `(${f.value})` : ''}
                          </span>
                          <span className="font-mono font-semibold">
                            {f.impact > 0 ? `+${f.impact.toFixed(2)}` : f.impact.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Stage 2 Estimated Duration Card */}
                {isDelayed && stage2Duration && (
                  <div className="rounded-xl border border-rail-cyan/35 bg-rail-cyan/5 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-rail-blue dark:text-rail-cyan">
                        Stage 2 • Regression Duration Estimate
                      </span>
                      <Badge variant={stage2Duration.source === 'demo' ? 'demo' : 'success'}>
                        {stage2Duration.source === 'demo' ? 'Illustrative' : 'Live'}
                      </Badge>
                    </div>
                    <div className="mt-2 flex items-baseline gap-3">
                      <span className="font-display text-3xl font-bold text-slate-900 dark:text-white">
                        {stage2Duration.predicted_delay_minutes} min
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        ({formatMinutesToHours(stage2Duration.predicted_delay_minutes)})
                      </span>
                    </div>
                    {stage2Duration.lower_bound_minutes !== undefined &&
                      stage2Duration.upper_bound_minutes !== undefined && (
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                          Illustrative / Interval band:{' '}
                          <strong>
                            {stage2Duration.lower_bound_minutes}–
                            {stage2Duration.upper_bound_minutes} min
                          </strong>
                        </p>
                      )}
                  </div>
                )}

                {/* Unified Module 7 Workflow Actions */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Link
                    to={`/explainability?id=${encodeURIComponent(result.prediction_id)}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-rail-cyan hover:text-rail-blue dark:border-slate-700 dark:bg-[#081529] dark:text-slate-200 dark:hover:text-rail-cyan"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    Explain with SHAP
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                  <Link
                    to={`/reliability?train=${encodeURIComponent(result.train_number)}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-rail-cyan hover:text-rail-blue dark:border-slate-700 dark:bg-[#081529] dark:text-slate-200 dark:hover:text-rail-cyan"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Check Uncertainty
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDateTime(result.timestamp)} IST
                  </span>
                  <span className="truncate">{result.model_version}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="rail-card p-6">
              <EmptyState
                icon={ShieldAlert}
                title="Ready for ML Inference"
                description="Submit the journey form to call POST /api/predict/classification. RailAI never fabricates random predictions when the backend is offline."
                action={
                  <button
                    type="button"
                    onClick={handlePreviewLayout}
                    className="rail-btn-secondary text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect Illustrative Demo Card
                  </button>
                }
              />
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};
