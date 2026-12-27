import React, { useEffect, useState } from 'react';
import { Calendar, Download, FileBarChart2, Printer } from 'lucide-react';
import { fetchAnalytics, fetchModelMetrics } from '../services/analyticsService';
import { fetchPredictionHistory } from '../services/predictionService';
import type {
  AnalyticsResponse,
  ModelMetricsResponse,
  PredictionHistoryRecord,
} from '../types';
import { exportToCsv, formatNumber } from '../utils/format';
import {
  formatDateTimeIST,
  isoToDdmmyyyy,
  toIstDateKey,
} from '../utils/datetime';
import { DatePicker } from '../components/common/DatePicker';
import { Badge } from '../components/common/Badge';
import { RailwayImage } from '../components/common/RailwayImage';
import { useToast } from '../components/common/Toast';
import { RAILWAY_PHOTOS } from '../utils/media';

export const Reports: React.FC = () => {
  const { addToast } = useToast();
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [metrics, setMetrics] = useState<ModelMetricsResponse | null>(null);
  const [history, setHistory] = useState<PredictionHistoryRecord[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    Promise.all([fetchAnalytics(), fetchModelMetrics(), fetchPredictionHistory()]).then(
      ([a, m, h]) => {
        setAnalytics(a);
        setMetrics(m);
        setHistory(h.records);
      }
    );
  }, []);

  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const filteredHistory = invalidRange
    ? []
    : history.filter((r) => {
        const d = toIstDateKey(r.created_at) ?? '';
        return (!dateFrom || d >= dateFrom) && (!dateTo || d <= dateTo);
      });

  const handleDownloadCsv = (type: 'history' | 'zones' | 'monthly') => {
    if (type === 'history') {
      exportToCsv(`railai-prediction-report-${dateFrom}_to_${dateTo}.csv`, filteredHistory.map((r) => ({ ...r })));
    } else if (type === 'zones' && analytics) {
      exportToCsv('railai-zone-analytics-report.csv', analytics.zone_analysis.map((z) => ({ ...z })));
    } else if (type === 'monthly' && analytics) {
      exportToCsv('railai-monthly-delay-report.csv', analytics.monthly_trends.map((m) => ({ ...m })));
    }
    addToast({
      type: 'success',
      title: 'Report Downloaded',
      message: `CSV file generated for ${type} summary.`,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="no-print relative overflow-hidden rounded-3xl">
        <RailwayImage
          photo={RAILWAY_PHOTOS.chenabBridge}
          priority
          className="min-h-[164px]"
          showCaption
          overlayClassName="bg-gradient-to-r from-rail-navy/95 via-rail-navy/80 to-rail-blue/35"
        >
          <div className="relative z-10 flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
            <div>
              <Badge variant="info" className="w-fit">
                CSV &amp; Print Reports
              </Badge>
              <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                Reports &amp; Executive Summaries
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-200">
                Generate print-friendly summaries and downloadable CSV exports.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="rail-glass inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => handleDownloadCsv('history')}
                className="inline-flex items-center gap-2 rounded-xl bg-rail-cyan px-4 py-2 text-xs font-semibold text-rail-navy shadow-glow transition hover:bg-rail-cyan-light"
              >
                <Download className="h-4 w-4" />
                Export Prediction CSV
              </button>
            </div>
          </div>
        </RailwayImage>
      </section>

      {/* Date Range Controls */}
      <div className="no-print rail-card flex flex-col gap-4 p-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Calendar className="h-3.5 w-3.5 text-rail-cyan" /> From Date (DD-MM-YYYY)
          </label>
          <DatePicker
            value={dateFrom}
            maxDate={dateTo || undefined}
            placeholder="All dates"
            ariaLabel="Report from date (DD-MM-YYYY)"
            onChange={setDateFrom}
          />
        </div>
        <div className="flex-1">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Calendar className="h-3.5 w-3.5 text-rail-cyan" /> To Date (DD-MM-YYYY)
          </label>
          <DatePicker
            value={dateTo}
            minDate={dateFrom || undefined}
            placeholder="All dates"
            ariaLabel="Report to date (DD-MM-YYYY)"
            onChange={setDateTo}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
              className="rail-btn-secondary text-xs"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => handleDownloadCsv('monthly')}
            className="rail-btn-secondary text-xs"
          >
            Monthly CSV
          </button>
          <button
            type="button"
            onClick={() => handleDownloadCsv('zones')}
            className="rail-btn-secondary text-xs"
          >
            Zone CSV
          </button>
        </div>
      </div>

      {invalidRange && (
        <p className="no-print text-xs font-medium text-rose-600 dark:text-rose-400">
          Invalid reporting window: Start date cannot be later than end date.
        </p>
      )}

      {/* Printable Report Header */}
      <div className="rail-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rail-blue dark:text-rail-cyan">
              RailAI Intelligence Report
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
              Railway Delay Prediction &amp; Analytics Digest
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Reporting Window: {dateFrom ? isoToDdmmyyyy(dateFrom) : 'All'} to{' '}
              {dateTo ? isoToDdmmyyyy(dateTo) : 'All'} • Generated{' '}
              {formatDateTimeIST(new Date())}
            </p>
          </div>
          <Badge variant={analytics?.source === 'live' ? 'success' : 'demo'} dot>
            {analytics?.source === 'live' ? 'Live FastAPI Source' : 'Illustrative Sample Report'}
          </Badge>
        </div>

        {/* 4 Summary Modules */}
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileBarChart2 className="h-4 w-4 text-rail-cyan" />
              1. Historical Delay Summary
            </h4>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Total Journeys Analysed</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {analytics ? formatNumber(analytics.summary.total_historical_journeys) : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Historical On-Time Rate</dt>
                <dd className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {analytics ? `${analytics.summary.historical_on_time_pct}%` : '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Average Delay Duration</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {analytics ? `${analytics.summary.avg_predicted_delay_min} min` : '—'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileBarChart2 className="h-4 w-4 text-rail-blue dark:text-rail-cyan" />
              2. Prediction Summary (Filtered Range)
            </h4>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Records in Range</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {filteredHistory.length}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Flagged Delayed</dt>
                <dd className="font-semibold text-rose-600 dark:text-rose-400">
                  {filteredHistory.filter((r) => r.prediction === 'Delayed').length}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Flagged On Time</dt>
                <dd className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {filteredHistory.filter((r) => r.prediction === 'On Time').length}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileBarChart2 className="h-4 w-4 text-emerald-500" />
              3. Model Performance Report
            </h4>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Classification ROC-AUC</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                  {metrics?.classification.roc_auc?.toFixed(3) ?? 'Pending backend'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Classification F1-Score</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                  {metrics?.classification.f1_score?.toFixed(3) ?? 'Pending backend'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Regression MAE / RMSE</dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                  {metrics?.regression.mae !== null && metrics?.regression.mae !== undefined
                    ? `${metrics.regression.mae.toFixed(2)}m / ${metrics.regression.rmse?.toFixed(2)}m`
                    : 'Pending backend'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/40">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileBarChart2 className="h-4 w-4 text-amber-500" />
              4. Analytics Snapshot
            </h4>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Zones Covered</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">
                  {analytics?.zone_analysis.length ?? '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Peak Delay Window</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">20–24h (Late Evening)</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Peak Seasonal Regime</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">Winter (Dec–Jan) &amp; Monsoon</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
};
