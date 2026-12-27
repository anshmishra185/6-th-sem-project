import React, { useState } from 'react';
import { Clock, Eye, FileDown, Gauge, Loader2, MapPin } from 'lucide-react';
import { PredictionForm } from '../components/forms/PredictionForm';
import { downloadRegressionAnalysisPdf } from '../services/regressionApi';
import { CircularGauge } from '../components/charts/CircularGauge';
import { RailwayImage } from '../components/common/RailwayImage';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { EmptyState } from '../components/common/EmptyState';
import { useToast } from '../components/common/Toast';
import {
  getIllustrativeDurationPreview,
  predictDuration,
  type ClassificationModelKey,
} from '../services/predictionService';
import type { ClassificationRequest, DurationResponse } from '../types';
import { RAILWAY_PHOTOS } from '../utils/media';
import { DelayForecastLogo } from '../components/logos';
import { formatDateTime, formatMinutesToHours, formatShortDate } from '../utils/format';
import { getTodayIstIso, addMinutesToLocalIst, isoToDdmmyyyy } from '../utils/datetime';

const REG_MODEL_OPTIONS: Array<{ key: ClassificationModelKey; label: string; desc: string }> = [
  { key: 'best', label: 'Best Validated', desc: 'Balanced RMSE, MAE, R² & speed' },
  { key: 'catboost', label: 'CatBoost Regressor', desc: 'v1.0 • Native categoricals' },
  { key: 'xgboost', label: 'XGBoost Regressor', desc: 'v1.0 • Hist + OrdinalEncoder' },
  { key: 'lightgbm', label: 'LightGBM Regressor', desc: 'v1.0 • Leaf-wise native cats' },
];

export const DelayForecast: React.FC = () => {
  const { addToast } = useToast();
  const [selectedModel, setSelectedModel] = useState<ClassificationModelKey>('best');
  const [loading, setLoading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [result, setResult] = useState<DurationResponse | null>(null);
  const [summaryInput, setSummaryInput] = useState<ClassificationRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const filename = await downloadRegressionAnalysisPdf();
      addToast({
        type: 'success',
        title: 'PDF Report Downloaded',
        message: `${filename} exported successfully.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'PDF Export Failed',
        message: err instanceof Error ? err.message : 'Unable to generate PDF report.',
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSubmit = async (values: ClassificationRequest) => {
    setLoading(true);
    setError(null);
    setSummaryInput(values);

    const res = await predictDuration(values, selectedModel);
    setLoading(false);

    if (res.data) {
      setResult(res.data);
      addToast({
        type: 'success',
        title: 'Estimated Delay Duration Received',
        message: `${res.data.model_version}: ${res.data.predicted_delay_minutes} min (regression estimate).`,
      });
    } else {
      setResult(null);
      setError(res.error);
      addToast({
        type: 'warning',
        title: 'Regression API Unavailable',
        message: 'No fabricated duration estimate was generated. Check /api/regression/health.',
      });
    }
  };

  const showIllustrativeDemo = () => {
    const todayIst = getTodayIstIso();
    const input: ClassificationRequest = summaryInput ?? {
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
      incoming_rake_status: 'Delayed (<30m)',
      incoming_rake_delay_min: 20,
      season: 'Winter',
    };
    setSummaryInput(input);
    setResult(getIllustrativeDurationPreview(input));
  };

  const gaugeColor =
    !result
      ? '#00B4D8'
      : result.predicted_delay_minutes <= 15
        ? '#10B981'
        : result.predicted_delay_minutes <= 45
          ? '#F59E0B'
          : '#EF4444';

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="relative overflow-hidden rounded-3xl">
        <RailwayImage
          photo={RAILWAY_PHOTOS.vandeBharatArrival}
          priority
          className="min-h-[188px]"
          showCaption
          overlayClassName="bg-gradient-to-r from-rail-navy/92 via-rail-blue/75 to-rail-blue/35"
        >
          <div className="relative z-10 flex flex-col justify-between gap-3 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="info" className="w-fit">
                POST /api/regression/predict
              </Badge>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={handleExportPdf}
                className="rail-glass inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
              >
                {exportingPdf ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Generating PDF...
                  </>
                ) : (
                  <>
                    <FileDown className="h-3.5 w-3.5" />
                    Export Regression Analysis PDF
                  </>
                )}
              </button>
            </div>
            <div className="flex items-center gap-4">
              <DelayForecastLogo size={66} theme="dark" autoPlay className="shrink-0" />
              <div>
                <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  Expected Delay Duration
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-slate-200">
                  Regression-based estimation of expected delay in minutes and hours/minutes.
                </p>
              </div>
            </div>
          </div>
        </RailwayImage>
      </section>

      {error && (
        <StatusBanner
          variant="warning"
          title="Duration Regression Backend Offline"
          description={error}
          actionLabel="View 35 min Demo Example"
          onAction={showIllustrativeDemo}
        />
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-7">
          {/* Regression Model Selector */}
          <div className="rail-card p-4">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-rail-blue dark:text-rail-cyan">
              Regression Model Selection
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {REG_MODEL_OPTIONS.map((opt) => {
                const active = selectedModel === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSelectedModel(opt.key)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-rail-cyan bg-rail-blue/10 text-rail-blue dark:bg-rail-cyan/15 dark:text-rail-cyan'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-rail-cyan/50 dark:border-slate-700 dark:bg-[#081529] dark:text-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p className="mt-0.5 text-[10px] opacity-80">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <PredictionForm
            onSubmit={handleSubmit}
            loading={loading}
            submitLabel="Forecast Delay Duration"
          />
        </div>

        <div className="xl:col-span-5">
          {result ? (
            <div className="rail-card flex flex-col items-center p-6 text-center">
              <Badge variant={result.source === 'demo' ? 'demo' : 'success'} dot>
                {result.source === 'demo'
                  ? 'ILLUSTRATIVE DEMONSTRATION — NOT ML OUTPUT'
                  : 'ESTIMATED PREDICTION — REGRESSION'}
              </Badge>

              <div className="my-6">
                <CircularGauge
                  value={result.predicted_delay_minutes}
                  max={120}
                  label={`${result.predicted_delay_minutes}m`}
                  sublabel={formatMinutesToHours(result.predicted_delay_minutes)}
                  color={gaugeColor}
                  size={212}
                  strokeWidth={18}
                />
              </div>

              <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Predicted delay: {result.predicted_delay_minutes} minutes
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Equivalent to{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {formatMinutesToHours(result.predicted_delay_minutes)}
                </span>
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Badge
                  variant={
                    result.status === 'On Time Expected'
                      ? 'success'
                      : result.status === 'Minor Delay'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {result.status}
                </Badge>
                {result.lower_bound_minutes !== undefined &&
                  result.upper_bound_minutes !== undefined && (
                    <Badge variant="neutral">
                      ±1 RMSE ref: {result.lower_bound_minutes}–{result.upper_bound_minutes} min
                    </Badge>
                  )}
              </div>

              {summaryInput && (
                <div className="mt-6 w-full rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-left text-xs dark:border-slate-700 dark:bg-slate-900/50">
                  <p className="mb-2 flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                    <MapPin className="h-3.5 w-3.5 text-rail-cyan" />
                    Input Journey Summary
                  </p>
                  <div className="grid grid-cols-2 gap-y-1.5 text-slate-600 dark:text-slate-400">
                    <span>Train:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {summaryInput.train_number}
                    </span>
                    <span>Route:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {summaryInput.origin_station} → {summaryInput.destination_station}
                    </span>
                    <span>Departure:</span>
                    <span className="font-mono">
                      {formatShortDate(summaryInput.departure_date)} {String(summaryInput.departure_hour).padStart(2, '0')}:00
                    </span>
                    {(() => {
                      const depTime = `${String(summaryInput.departure_hour).padStart(2, '0')}:00`;
                      const exp = addMinutesToLocalIst(
                        summaryInput.departure_date,
                        depTime,
                        result.predicted_delay_minutes
                      );
                      if (!exp) return null;
                      return (
                        <>
                          <span>Expected Dep:</span>
                          <span className="font-mono font-semibold text-slate-900 dark:text-white">
                            {isoToDdmmyyyy(exp.date)} {exp.time}
                            {exp.dayOffset > 0 ? ` (+${exp.dayOffset}d)` : ''}
                          </span>
                        </>
                      );
                    })()}
                    <span>Incoming Rake:</span>
                    <span>{summaryInput.incoming_rake_status}</span>
                  </div>
                </div>
              )}

              <div className="mt-4 flex w-full items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span className="flex items-center gap-1 font-mono">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDateTime(result.timestamp)} IST
                </span>
                <span className="truncate">{result.model_version}</span>
              </div>
            </div>
          ) : (
            <div className="rail-card p-6">
              <EmptyState
                icon={Gauge}
                title="Duration Forecast Ready"
                description="Submit journey features to request a continuous delay estimate from your FastAPI regression model. You can also preview an illustrative 35-minute example layout."
                action={
                  <button
                    type="button"
                    onClick={showIllustrativeDemo}
                    className="rail-btn-secondary text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview 35-Minute Example
                  </button>
                }
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
