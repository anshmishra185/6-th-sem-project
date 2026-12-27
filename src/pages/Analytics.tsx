import React, { useEffect, useState } from 'react';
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
import type { AnalyticsResponse } from '../types';
import { RAILWAY_PHOTOS } from '../utils/media';
import { HistoricalIntelligenceVisual } from '../components/modules';
import { formatNumber } from '../utils/format';
import { isoToDdmmyyyy } from '../utils/datetime';
import { DatePicker } from '../components/common/DatePicker';
import { RailwayImage } from '../components/common/RailwayImage';
import { ChartCard } from '../components/charts/ChartCard';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { EmptyState, SkeletonBlock } from '../components/common/EmptyState';
import { CalendarDays } from 'lucide-react';

const PIE_COLORS = ['#10B981', '#00B4D8', '#145DA0', '#F59E0B', '#EF4444'];

function heatColor(val: number): string {
  if (val >= 50) return 'bg-rose-500/85 text-white';
  if (val >= 40) return 'bg-amber-500/80 text-white';
  if (val >= 30) return 'bg-sky-500/75 text-white';
  return 'bg-emerald-500/75 text-white';
}

export const Analytics: React.FC = () => {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const [zoneFilter, setZoneFilter] = useState<string>('All');
  const [windowFilter, setWindowFilter] = useState<string>('All');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [rangeError, setRangeError] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalytics().then((res) => {
      setData(res);
      setLoading(false);
    });
  }, []);

  const handleApplyDateFilter = async () => {
    if (startDate && endDate && startDate > endDate) {
      setRangeError('Start date cannot be later than end date.');
      return;
    }
    setRangeError(null);
    setFiltering(true);
    const res = await fetchAnalytics({
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    });
    setData(res);
    setFiltering(false);
  };

  const handleResetDateFilter = async () => {
    setStartDate('');
    setEndDate('');
    setZoneFilter('All');
    setWindowFilter('All');
    setRangeError(null);
    setFiltering(true);
    const res = await fetchAnalytics();
    setData(res);
    setFiltering(false);
  };

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <SkeletonBlock className="h-44 w-full rounded-3xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkeletonBlock className="h-72 w-full rounded-2xl" />
          <SkeletonBlock className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Module 06 Authentic Heritage Indian Railway Architecture Visual Identity */}
      <HistoricalIntelligenceVisual
        badges={
          <>
            <Badge variant="info">GET /api/analytics</Badge>
            <Badge variant={data.source === 'live' ? 'success' : 'demo'} dot>
              {data.source === 'live' ? 'Live Backend Analytics' : 'Illustrative Sample Data'}
            </Badge>
          </>
        }
      />

      {data.source === 'demo' && (
        <StatusBanner
          variant="warning"
          title="Sample Analytics Mode"
          description={data.data_note}
        />
      )}

      {/* Interactive Intelligence Filter Bar + Data-Derived Insights */}
      {(() => {
        const worstZone = [...data.zone_analysis].sort(
          (a, b) => b.avgDelayMin - a.avgDelayMin
        )[0];
        const peakWindow = [...data.departure_time_pattern].sort(
          (a, b) => b.avgDelayMin - a.avgDelayMin
        )[0];
        const peakMonth = [...data.monthly_trends].sort(
          (a, b) => b.avgDelayMin - a.avgDelayMin
        )[0];
        const availableRange = data.summary.date_range;
        const applied = data.summary.applied_filter;
        return (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="rail-card flex flex-col gap-3 p-4 xl:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-rail-blue dark:text-rail-cyan">
                  Interactive Historical Filters
                </p>
                {availableRange?.min_date && availableRange?.max_date && (
                  <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    Dataset: {isoToDdmmyyyy(availableRange.min_date)} to {isoToDdmmyyyy(availableRange.max_date)}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Start Date
                  </label>
                  <DatePicker
                    value={startDate}
                    minDate={availableRange?.min_date ?? undefined}
                    maxDate={endDate || availableRange?.max_date || undefined}
                    placeholder="DD-MM-YYYY"
                    ariaLabel="Historical start date (DD-MM-YYYY)"
                    onChange={(iso) => {
                      setStartDate(iso);
                      setRangeError(null);
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    End Date
                  </label>
                  <DatePicker
                    value={endDate}
                    minDate={startDate || availableRange?.min_date || undefined}
                    maxDate={availableRange?.max_date ?? undefined}
                    placeholder="DD-MM-YYYY"
                    ariaLabel="Historical end date (DD-MM-YYYY)"
                    onChange={(iso) => {
                      setEndDate(iso);
                      setRangeError(null);
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Railway Zone
                  </label>
                  <select
                    value={zoneFilter}
                    onChange={(e) => setZoneFilter(e.target.value)}
                    className="rail-input py-2 text-xs"
                  >
                    <option value="All">All Recorded Zones</option>
                    {data.zone_analysis.map((z) => (
                      <option key={z.zone} value={z.zone}>
                        {z.zone} — {z.zoneName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Departure Period
                  </label>
                  <select
                    value={windowFilter}
                    onChange={(e) => setWindowFilter(e.target.value)}
                    className="rail-input py-2 text-xs"
                  >
                    <option value="All">All Departure Windows</option>
                    {data.departure_time_pattern.map((w) => (
                      <option key={w.window} value={w.window}>
                        {w.window}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {rangeError ? (
                    <span className="font-semibold text-rose-600 dark:text-rose-400">{rangeError}</span>
                  ) : (
                    <>
                      Active slice: Zone <strong>{zoneFilter}</strong> • Window{' '}
                      <strong>{windowFilter}</strong>
                      {(applied?.start_date || applied?.end_date) && (
                        <>
                          {' '}• Dates{' '}
                          <strong className="font-mono">
                            {applied.start_date ? isoToDdmmyyyy(applied.start_date) : 'Start'} →{' '}
                            {applied.end_date ? isoToDdmmyyyy(applied.end_date) : 'End'}
                          </strong>
                        </>
                      )}
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={filtering}
                    onClick={handleResetDateFilter}
                    className="rail-btn-secondary px-3 py-1.5 text-[11px]"
                  >
                    Reset Filter
                  </button>
                  <button
                    type="button"
                    disabled={filtering}
                    onClick={handleApplyDateFilter}
                    className="rail-btn-primary px-3.5 py-1.5 text-[11px]"
                  >
                    {filtering ? 'Applying...' : 'Apply Date Filter'}
                  </button>
                </div>
              </div>
            </div>

            <div className="rail-card p-4 xl:col-span-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-rail-blue dark:text-rail-cyan">
                Auto-Computed Historical Insights ({data.source === 'demo' ? 'Sample Data' : 'Live Data'})
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#081529]">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Highest Avg Zone Delay
                  </p>
                  <p className="mt-0.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                    {worstZone ? `${worstZone.zone} (${worstZone.avgDelayMin} min)` : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#081529]">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Peak Departure Window
                  </p>
                  <p className="mt-0.5 font-display text-sm font-bold text-amber-600 dark:text-amber-400">
                    {peakWindow ? `${peakWindow.window} (${peakWindow.avgDelayMin}m)` : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3 dark:bg-[#081529]">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Highest Delay Month
                  </p>
                  <p className="mt-0.5 font-display text-sm font-bold text-rose-600 dark:text-rose-400">
                    {peakMonth ? `${peakMonth.month} (${peakMonth.avgDelayMin}m)` : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Quick Historical Stats Strip */}
      {data.summary.total_historical_journeys === 0 && (
        <div className="rail-card p-6">
          <EmptyState
            icon={CalendarDays}
            title="No historical records found in selected date range"
            description="Adjust the Start Date / End Date within the available dataset range or click Reset Filter."
            action={
              <button
                type="button"
                onClick={handleResetDateFilter}
                className="rail-btn-secondary text-xs"
              >
                Reset Filter
              </button>
            }
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rail-card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Historical Journeys</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {formatNumber(data.summary.total_historical_journeys)}
          </p>
        </div>
        <div className="rail-card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Historical On-Time Rate</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {data.summary.historical_on_time_pct}%
          </p>
        </div>
        <div className="rail-card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Avg Delay Duration</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-600 dark:text-amber-400">
            {data.summary.avg_predicted_delay_min} min
          </p>
        </div>
        <div className="rail-card p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Zones Tracked</p>
          <p className="mt-1 font-display text-2xl font-bold text-rail-blue dark:text-rail-cyan">
            {data.zone_analysis.length}
          </p>
        </div>
      </div>

      {/* Subtle Station Architecture Highlight Strip (kept separate from light chart canvases) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 shadow-card dark:border-slate-800">
        <RailwayImage
          photo={RAILWAY_PHOTOS.howrahExterior}
          className="min-h-[104px]"
          showCaption
          overlayClassName="bg-gradient-to-r from-rail-navy/92 via-rail-navy/78 to-rail-blue/45"
        >
          <div className="relative z-10 flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-rail-cyan-light">
                Corridor Analytics Context
              </p>
              <p className="text-sm font-semibold text-white">
                Charts below use clean light/dark canvases for maximum statistical readability
              </p>
            </div>
            <Badge variant="info" className="w-fit">
              Howrah • Major Eastern Hub
            </Badge>
          </div>
        </RailwayImage>
      </div>

      {/* Row 1: Monthly Area + Distribution Donut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <ChartCard
          className="lg:col-span-7"
          title="Monthly Delayed vs On-Time Volume"
          subtitle="Seasonal impact across fog (Dec–Jan) and monsoon (Jul–Aug) months"
        >
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthly_trends} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="onTimeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="delayedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="onTimeCount" name="On-Time" stroke="#10B981" strokeWidth={2.5} fill="url(#onTimeGrad)" />
                <Area type="monotone" dataKey="delayedCount" name="Delayed" stroke="#EF4444" strokeWidth={2.5} fill="url(#delayedGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          className="lg:col-span-5"
          title="Train Delay Distribution"
          subtitle="Share of journeys across delay severity buckets"
        >
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.delay_distribution}
                  dataKey="count"
                  nameKey="bucket"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={96}
                  paddingAngle={3}
                >
                  {data.delay_distribution.map((entry, idx) => (
                    <Cell key={entry.bucket} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => formatNumber(v)}
                  contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Row 2: Zone Analysis + Departure Time Pattern */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Zone-Wise Delay & Punctuality"
          subtitle="Average delay (minutes) vs on-time rate (%) across available zones"
        >
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={
                  zoneFilter === 'All'
                    ? data.zone_analysis
                    : data.zone_analysis.filter((z) => z.zone === zoneFilter)
                }
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="zone" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="avgDelayMin" name="Avg Delay (min)" fill="#145DA0" radius={[6, 6, 0, 0]} />
                <Bar dataKey="onTimePct" name="On-Time (%)" fill="#00B4D8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Delay Pattern by Departure Time"
          subtitle="Average delay minutes and delay rate by scheduled departure window"
        >
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={
                  windowFilter === 'All'
                    ? data.departure_time_pattern
                    : data.departure_time_pattern.filter((w) => w.window === windowFilter)
                }
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="window" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="avgDelayMin" name="Avg Delay (min)" stroke="#F59E0B" strokeWidth={3} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="delayRatePct" name="Delay Rate (%)" stroke="#EF4444" strokeWidth={2.5} dot={{ r: 3.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* Row 3: Feature Importance + Delay Heatmap + Category Averages */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <ChartCard
          className="xl:col-span-5"
          title="Feature Importance"
          subtitle={
            data.source === 'live'
              ? 'Relative feature contribution from active ML model'
              : 'Illustrative placeholder weights until model export connects'
          }
        >
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.feature_importance}
                layout="vertical"
                margin={{ top: 0, right: 18, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis type="category" dataKey="feature" width={135} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  formatter={(v: number) => `${(v * 100).toFixed(1)}%`}
                  contentStyle={{ borderRadius: 12, backgroundColor: '#071B35', color: '#fff', fontSize: 12, border: 'none' }}
                />
                <Bar dataKey="importance" name="Weight" fill="#00B4D8" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          className="xl:col-span-4"
          title="Day × Time Delay Heatmap"
          subtitle="Average delay minutes by weekday and departure period"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-1.5 text-center text-xs">
              <thead>
                <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-1 text-left">Day</th>
                  <th>Morning</th>
                  <th>Afternoon</th>
                  <th>Evening</th>
                  <th>Night</th>
                </tr>
              </thead>
              <tbody>
                {data.heatmap.map((row) => (
                  <tr key={row.day}>
                    <td className="pr-2 text-left font-semibold text-slate-700 dark:text-slate-300">
                      {row.day}
                    </td>
                    {(['Morning', 'Afternoon', 'Evening', 'Night'] as const).map((slot) => (
                      <td
                        key={slot}
                        className={`rounded-lg py-2 font-mono font-semibold ${heatColor(row[slot])}`}
                      >
                        {row[slot]}m
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <ChartCard
          className="xl:col-span-3"
          title="Avg Delay by Category"
          subtitle="Category-level duration profile"
        >
          <div className="space-y-3 pt-1">
            {data.delay_by_category.map((cat) => (
              <div
                key={cat.category}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/50"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {cat.category}
                  </span>
                  <span className="font-mono font-bold text-rail-blue dark:text-rail-cyan">
                    {cat.avgDelayMin}m
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {formatNumber(cat.count)} journeys
                </p>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>
    </div>
  );
};
