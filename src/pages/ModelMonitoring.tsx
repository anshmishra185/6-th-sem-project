import React, { useEffect, useState } from 'react';
import { Activity, CheckCircle2, Clock, Database, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RailwayImage } from '../components/common/RailwayImage';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { ChartCard } from '../components/charts/ChartCard';
import { EmptyState, SkeletonBlock } from '../components/common/EmptyState';
import { RAILWAY_PHOTOS } from '../utils/media';
import { fetchMonitoringOverview } from '../services/intelligenceService';
import type { MonitoringOverviewResponse } from '../types';

export const ModelMonitoring: React.FC = () => {
  const [data, setData] = useState<MonitoringOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const res = await fetchMonitoringOverview();
    setData(res);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-44 w-full rounded-3xl" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <SkeletonBlock className="h-28 w-full rounded-2xl" />
          <SkeletonBlock className="h-28 w-full rounded-2xl" />
          <SkeletonBlock className="h-28 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="relative overflow-hidden rounded-3xl">
        <RailwayImage
          photo={RAILWAY_PHOTOS.csmtPlatform}
          priority
          className="min-h-[188px]"
          showCaption
          overlayClassName="bg-gradient-to-r from-rail-navy/95 via-rail-navy/82 to-rail-blue/40"
        >
          <div className="relative z-10 flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">MLOps &amp; Lifecycle</Badge>
                <Badge variant={data.available ? 'success' : 'warning'} dot>
                  {data.available ? 'Telemetry Connected' : 'Awaiting Production Telemetry'}
                </Badge>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                Model Monitoring &amp; Drift
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-200">
                Track active model versions, data quality audits, inference volume, drift indicators,
                and retraining history.
              </p>
            </div>
            <button
              type="button"
              onClick={load}
              className="rail-glass inline-flex w-fit items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Status
            </button>
          </div>
        </RailwayImage>
      </section>

      {!data.available && (
        <StatusBanner
          variant="warning"
          title="Drift & Production Volume Not Fabricated"
          description={data.note}
        />
      )}

      {/* Active Model Version Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {data.active_versions.map((v) => (
          <div key={v.task} className="rail-card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {v.task} Pipeline
              </span>
              <Badge
                variant={
                  v.status === 'Online'
                    ? 'success'
                    : v.status === 'Experimental'
                      ? 'experimental'
                      : 'warning'
                }
                dot
              >
                {v.status}
              </Badge>
            </div>
            <div>
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                {v.model_name}
              </p>
              <p className="mt-0.5 font-mono text-xs text-rail-blue dark:text-rail-cyan">
                {v.version}
              </p>
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span>{v.validation_summary}</span>
              <span>{v.last_trained ? v.last_trained : 'Not trained'}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Drift & Volume */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="rail-card flex h-full flex-col justify-between space-y-4 p-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <ShieldAlert className="h-4 w-4 text-amber-500" />
                Input &amp; Feature Drift Status
              </div>
              <p className="mt-3 font-display text-4xl font-bold text-slate-900 dark:text-white">
                {data.drift_status.psi_score !== null
                  ? `PSI ${data.drift_status.psi_score.toFixed(3)}`
                  : '—'}
              </p>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {data.drift_status.summary}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 text-[11px] text-slate-600 dark:bg-[#081529] dark:text-slate-400">
              <strong className="text-slate-800 dark:text-slate-200">Reference Policy:</strong>{' '}
              Drift detection (PSI / KS-test) is disabled until both a reference training feature
              snapshot and logged inference records exist in PostgreSQL.
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <ChartCard
            title="Daily Inference Volume"
            subtitle="Production prediction count logged to PostgreSQL"
          >
            {data.prediction_volume.length > 0 ? (
              <div className="h-[230px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.prediction_volume}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#00B4D8"
                      fill="#00B4D8"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                icon={Activity}
                title="No Production Inference Volume Recorded"
                description="Connect FastAPI + PostgreSQL logging to populate daily prediction volume charts."
              />
            )}
          </ChartCard>
        </div>
      </div>

      {/* Data Quality Checks + Retraining History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Pipeline Data Quality & Leakage Audits"
          subtitle="Automated and schema-level integrity checks"
        >
          <div className="space-y-3">
            {data.data_quality_checks.map((chk) => (
              <div
                key={chk.check}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5 dark:border-slate-800"
              >
                <div className="flex items-start gap-2.5">
                  {chk.status === 'Passed' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : chk.status === 'Warning' ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  ) : (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {chk.check}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {chk.detail}
                    </p>
                  </div>
                </div>
                <Badge
                  variant={
                    chk.status === 'Passed'
                      ? 'success'
                      : chk.status === 'Warning'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {chk.status}
                </Badge>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="Retraining History Log"
          subtitle="MLflow / registry training run timeline"
        >
          {data.retraining_history.length > 0 ? (
            <div className="space-y-2.5 text-xs">
              {data.retraining_history.map((r) => (
                <div
                  key={r.version}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 p-3 dark:border-slate-800"
                >
                  <div>
                    <p className="font-mono font-semibold text-slate-900 dark:text-white">
                      {r.version}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">{r.trigger}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-emerald-600 dark:text-emerald-400">{r.outcome}</p>
                    <p className="text-[11px] text-slate-400">{r.date}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Database}
              title="No Retraining Runs Logged"
              description="Once MLflow tracking and model training jobs run in Google Colab / FastAPI, version promotion history will appear here."
            />
          )}
        </ChartCard>
      </div>
    </div>
  );
};

export default ModelMonitoring;
