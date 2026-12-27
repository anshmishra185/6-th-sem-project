import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Sparkles,
  TrainFront,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchAnalytics } from '../services/analyticsService';
import { fetchPredictionHistory } from '../services/predictionService';
import type { AnalyticsResponse, PredictionHistoryRecord } from '../types';
import { RAILWAY_PHOTOS } from '../utils/media';
import { formatDateTime, formatNumber } from '../utils/format';
import { RailwayImage } from '../components/common/RailwayImage';
import { KpiCard } from '../components/dashboard/KpiCard';
import { ChartCard } from '../components/charts/ChartCard';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { UnifiedPlatformVisual } from '../components/modules';
import { MainProjectBrand } from '../components/branding/MainProjectBrand';
import { SkeletonBlock } from '../components/common/EmptyState';
import {
  DelayForecastLogo,
  ExplainableAILogo,
  HistoricalIntelligenceLogo,
  MultiModelLogo,
  PropagationNetworkLogo,
  ReliabilityLogo,
  UnifiedPlatformLogo,
} from '../components/logos';

export const Dashboard: React.FC = () => {
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [history, setHistory] = useState<PredictionHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    const [analyticsRes, historyRes] = await Promise.all([
      fetchAnalytics(),
      fetchPredictionHistory(),
    ]);
    setAnalytics(analyticsRes);
    setHistory(historyRes.records.slice(0, 6));
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const summary = analytics?.summary;
  const onTimeVsDelayed = summary
    ? [
        { name: 'On Time', value: summary.predicted_on_time_journeys, color: '#10B981' },
        { name: 'Delayed', value: summary.predicted_delayed_journeys, color: '#EF4444' },
      ]
    : [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Independent RailAI 2.0 + Optional Official Indian Railways Logo Slot */}
      <MainProjectBrand theme="dark" compact />

      {/* Module 07 Authentic Vande Bharat Express Hero Visual Identity */}
      <UnifiedPlatformVisual
        badges={
          <>
            <span className="rail-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-cyan-200">
              <Sparkles className="h-3.5 w-3.5" />
              RailAI 2.0 • Unified Intelligence Platform
            </span>
            {analytics && (
              <span className="rail-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-white/90">
                <span
                  className={`h-2 w-2 rounded-full ${
                    analytics.source === 'live' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {analytics.source === 'live'
                  ? 'Connected to FastAPI & PostgreSQL'
                  : 'Demo Mode • Sample Historical Data'}
              </span>
            )}
          </>
        }
        footerMeta={
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/predict"
              className="inline-flex items-center gap-2 rounded-xl bg-rail-cyan px-5 py-2.5 text-sm font-semibold text-rail-navy shadow-glow transition hover:bg-rail-cyan-light"
            >
              Explore Predictions
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/analytics"
              className="rail-glass inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <BarChart3 className="h-4 w-4" />
              View Analytics
            </Link>
          </div>
        }
      />

      {/* Seven Differentiating Innovations Quick Command Strip */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rail-blue dark:text-rail-cyan">
              RailAI 2.0 Architecture
            </p>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Seven Differentiating Capabilities
            </h3>
          </div>
          <Badge variant={analytics?.source === 'live' ? 'success' : 'demo'} dot>
            {analytics?.source === 'live' ? 'Model Mode' : 'Demo Mode'}
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {[
            { num: '01', label: 'Explainable AI', sub: 'SHAP Waterfall', to: '/explainability', Logo: ExplainableAILogo },
            { num: '02', label: 'Multi-Model ML', sub: 'Cat / XGB / LGBM', to: '/models', Logo: MultiModelLogo },
            { num: '03', label: '2-Stage Forecast', sub: 'Prob + Minutes', to: '/predict', Logo: DelayForecastLogo },
            { num: '04', label: 'Propagation Net', sub: 'Graph • Beta', to: '/propagation-risk', Logo: PropagationNetworkLogo },
            { num: '05', label: 'Reliability', sub: 'Conformal 90%', to: '/reliability', Logo: ReliabilityLogo },
            { num: '06', label: 'Historical Intel', sub: 'Patterns & Heat', to: '/analytics', Logo: HistoricalIntelligenceLogo },
            { num: '07', label: 'Unified Platform', sub: 'Brand & MLOps', to: '/brand-studio', Logo: UnifiedPlatformLogo },
          ].map(({ num, label, sub, to, Logo }) => (
            <Link
              key={num}
              to={to}
              className="rail-card rail-card-hover group flex flex-col justify-between p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <Logo size={38} theme="dark" autoPlay={false} />
                <span className="font-mono text-[10px] font-bold text-rail-blue dark:text-rail-cyan">
                  {num}
                </span>
              </div>
              <div className="mt-2.5 flex items-end justify-between gap-1">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{label}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">{sub}</p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-rail-cyan" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Honest Data Source Notice */}
      {analytics?.source === 'demo' && (
        <StatusBanner
          variant="warning"
          title="Backend Disconnected — Illustrative Sample Dashboard"
          description="Live FastAPI endpoints were not reachable. Charts and historical summaries below use clearly labelled illustrative sample data. Model ROC-AUC stays blank until GET /api/analytics or /api/models/metrics responds with real evaluation results."
          actionLabel="Retry Connection"
          onAction={loadData}
        />
      )}

      {/* Subtle Indian Railway Station Operations Welcome Strip */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 shadow-card dark:border-slate-800">
        <RailwayImage
          photo={RAILWAY_PHOTOS.csmtExterior}
          className="min-h-[112px]"
          showCaption
          overlayClassName="bg-gradient-to-r from-rail-navy/92 via-rail-navy/82 to-rail-blue/65"
        >
          <div className="relative z-10 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rail-cyan-light">
                Operations Intelligence Overview
              </p>
              <h3 className="mt-0.5 font-display text-lg font-bold text-white">
                Indian Railways Historical &amp; ML Analytics Command View
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rail-glass rounded-xl px-3 py-1.5 text-xs font-medium text-white">
                Historical Data • Verified Schema
              </span>
              <span className="rail-glass rounded-xl px-3 py-1.5 text-xs font-medium text-cyan-200">
                Real Station Architecture
              </span>
            </div>
          </div>
        </RailwayImage>
      </section>

      {/* KPI Cards Grid */}
      {loading || !summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <KpiCard
            label="Historical Journeys Analysed"
            value={summary.total_historical_journeys}
            icon={Database}
            tone="navy"
            subtitle="Indexed historical records"
            badgeText={analytics.source === 'live' ? 'DB' : 'Sample'}
          />
          <KpiCard
            label="Predicted Delayed Journeys"
            value={summary.predicted_delayed_journeys}
            icon={Clock}
            tone="rose"
            subtitle="Classification outcome"
            badgeText={analytics.source === 'live' ? 'ML' : 'Sample'}
          />
          <KpiCard
            label="Predicted On-Time Journeys"
            value={summary.predicted_on_time_journeys}
            icon={CheckCircle2}
            tone="emerald"
            subtitle="Within ≤15 min threshold"
            badgeText={analytics.source === 'live' ? 'ML' : 'Sample'}
          />
          <KpiCard
            label="Average Predicted Delay"
            value={summary.avg_predicted_delay_min}
            suffix=" min"
            icon={TrendingUp}
            tone="amber"
            subtitle="Across delayed predictions"
            badgeText={analytics.source === 'live' ? 'Reg' : 'Sample'}
          />
          <KpiCard
            label="Model ROC-AUC"
            value={summary.model_roc_auc}
            decimals={3}
            icon={Cpu}
            tone="cyan"
            subtitle={summary.model_roc_auc === null ? 'Awaiting trained backend' : 'Validation set score'}
            badgeText={summary.model_roc_auc === null ? 'Pending' : 'Verified'}
          />
          <KpiCard
            label="Total Predictions Generated"
            value={summary.total_predictions_generated}
            icon={Activity}
            tone="blue"
            subtitle="Stored inference events"
            badgeText={analytics.source === 'live' ? 'Live' : 'Sample'}
          />
        </div>
      )}

      {/* Primary Charts Row */}
      {analytics && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <ChartCard
            className="lg:col-span-8"
            title="Monthly Railway Delay Trend"
            subtitle="Average historical delay duration (minutes) and on-time percentage by month"
            action={
              <Badge variant={analytics.source === 'live' ? 'success' : 'demo'} dot>
                {analytics.source === 'live' ? 'Historical DB' : 'Illustrative Sample'}
              </Badge>
            }
          >
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.monthly_trends} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 12, fill: '#64748b' }} unit="m" />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: '#64748b' }} unit="%" domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: '#cbd5e1',
                      backgroundColor: '#071B35',
                      color: '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="avgDelayMin"
                    name="Avg Delay (min)"
                    stroke="#00B4D8"
                    strokeWidth={3}
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="onTimePct"
                    name="On-Time (%)"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard
            className="lg:col-span-4"
            title="On-Time vs Delayed"
            subtitle="Journey classification split"
            action={
              <Badge variant={analytics.source === 'live' ? 'info' : 'demo'}>
                {analytics.source === 'live' ? 'API Data' : 'Sample'}
              </Badge>
            }
          >
            <div className="h-[245px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={onTimeVsDelayed}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={4}
                  >
                    {onTimeVsDelayed.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => formatNumber(val)}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: '#cbd5e1',
                      backgroundColor: '#071B35',
                      color: '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
              Historical on-time rate:{' '}
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {analytics.summary.historical_on_time_pct}%
              </span>
            </p>
          </ChartCard>
        </div>
      )}

      {/* Secondary Charts Row */}
      {analytics && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <ChartCard
            title="Delay Distribution"
            subtitle="Journeys grouped by delay severity bucket"
          >
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.delay_distribution} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      backgroundColor: '#071B35',
                      color: '#fff',
                      fontSize: 12,
                      border: 'none',
                    }}
                  />
                  <Bar dataKey="count" name="Journeys" fill="#145DA0" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard
            title="Zone-Wise Delay Analysis"
            subtitle="Average delay by Indian Railways zone"
          >
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.zone_analysis}
                  layout="vertical"
                  margin={{ top: 4, right: 14, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis type="number" unit="m" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis type="category" dataKey="zone" width={40} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      backgroundColor: '#071B35',
                      color: '#fff',
                      fontSize: 12,
                      border: 'none',
                    }}
                  />
                  <Bar dataKey="avgDelayMin" name="Avg Delay (min)" fill="#00B4D8" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard
            title="Prediction Activity"
            subtitle="Weekly inference volume and delayed flags"
          >
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.prediction_activity} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="predGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00B4D8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#00B4D8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      backgroundColor: '#071B35',
                      color: '#fff',
                      fontSize: 12,
                      border: 'none',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="predictions"
                    name="Total Predictions"
                    stroke="#00B4D8"
                    strokeWidth={2.5}
                    fill="url(#predGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="delayed"
                    name="Flagged Delayed"
                    stroke="#EF4444"
                    strokeWidth={2}
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      )}

      {/* Recent Predictions Table + Quick Authentic Showcase */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rail-card overflow-hidden xl:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white sm:text-base">
                Recent Predictions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Latest classification and regression records
              </p>
            </div>
            <Link
              to="/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-rail-blue hover:text-rail-cyan dark:text-rail-cyan"
            >
              View all history
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-900/50 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">ID</th>
                  <th className="px-4 py-3">Train</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Result</th>
                  <th className="px-4 py-3">Prob.</th>
                  <th className="px-4 py-3">Est. Delay</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((row) => (
                  <tr
                    key={row.prediction_id}
                    className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="whitespace-nowrap px-5 py-3 font-mono font-medium text-slate-700 dark:text-slate-300">
                      {row.prediction_id}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {row.train_number}
                      </div>
                      <div className="max-w-[160px] truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {row.train_name}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                      {row.origin} → {row.destination}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={row.prediction === 'On Time' ? 'success' : 'danger'} dot>
                        {row.prediction}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">
                      {row.delay_probability}%
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700 dark:text-slate-300">
                      {row.estimated_delay_min} min
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-500 dark:text-slate-400">
                      {formatDateTime(row.created_at)} IST
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Indian Railways Feature Card */}
        <div className="rail-card flex flex-col overflow-hidden xl:col-span-4">
          <RailwayImage
            photo={RAILWAY_PHOTOS.rajdhaniWap7}
            className="h-48"
            showCaption
            overlayClassName="bg-gradient-to-t from-rail-navy/80 via-transparent to-transparent"
          >
            <div className="absolute bottom-3 left-4">
              <Badge variant="info">Indian Railways</Badge>
            </div>
          </RailwayImage>
          <div className="flex flex-1 flex-col justify-between p-5">
            <div className="space-y-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <TrainFront className="h-4 w-4 text-rail-cyan" />
                Corridor Intelligence Modules
              </h3>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Inspect delay probabilities, regression-based duration estimates, historical zone patterns, and incoming-rake risk indicators in one unified dashboard.
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link to="/duration-forecast" className="rail-btn-secondary py-2 text-xs">
                Duration Forecast
              </Link>
              <Link to="/models" className="rail-btn-secondary py-2 text-xs">
                Model Metrics
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
