import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpDown, ChevronLeft, ChevronRight, Search, TrainFront } from 'lucide-react';
import { fetchTrains } from '../services/analyticsService';
import type { DelayCategory, TrainRecord } from '../types';
import { getVerifiedTrainThumbnail, RAILWAY_PHOTOS } from '../utils/media';
import { formatNumber, formatShortDate } from '../utils/format';
import { RailwayImage } from '../components/common/RailwayImage';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { EmptyState, SkeletonBlock } from '../components/common/EmptyState';
import { DatePicker } from '../components/common/DatePicker';

type SortKey = 'train_number' | 'avg_historical_delay_min' | 'on_time_rate_pct' | 'distance_km';

const PAGE_SIZE = 7;

const CATEGORY_BADGE: Record<DelayCategory, 'success' | 'info' | 'warning' | 'danger'> = {
  'On Time (0–15 min)': 'success',
  'Minor (16–45 min)': 'info',
  'Moderate (46–90 min)': 'warning',
  'Severe (>90 min)': 'danger',
};

export const TrainExplorer: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [trains, setTrains] = useState<TrainRecord[]>([]);
  const [source, setSource] = useState<'live' | 'demo'>('demo');
  const [loading, setLoading] = useState(true);

  const [trainQuery, setTrainQuery] = useState(searchParams.get('q') || '');
  const [sourceFilter, setSourceFilter] = useState('');
  const [destFilter, setDestFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('avg_historical_delay_min');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setTrainQuery(q);
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    fetchTrains().then((res) => {
      setTrains(res.trains);
      setSource(res.source);
      setLoading(false);
    });
  }, []);

  const uniqueSources = useMemo(
    () => Array.from(new Set(trains.map((t) => `${t.source_code} — ${t.source_station}`))),
    [trains]
  );
  const uniqueDests = useMemo(
    () => Array.from(new Set(trains.map((t) => `${t.destination_code} — ${t.destination_station}`))),
    [trains]
  );

  const filtered = useMemo(() => {
    return trains
      .filter((t) => {
        const q = trainQuery.trim().toLowerCase();
        const matchQ =
          !q ||
          t.train_number.toLowerCase().includes(q) ||
          t.train_name.toLowerCase().includes(q) ||
          t.source_station.toLowerCase().includes(q) ||
          t.destination_station.toLowerCase().includes(q) ||
          t.zone.toLowerCase().includes(q);
        const matchSrc =
          !sourceFilter || `${t.source_code} — ${t.source_station}` === sourceFilter;
        const matchDst =
          !destFilter || `${t.destination_code} — ${t.destination_station}` === destFilter;
        const matchDate = !dateFilter || t.journey_date === dateFilter;
        const matchCat = !categoryFilter || t.delay_category === categoryFilter;
        return matchQ && matchSrc && matchDst && matchDate && matchCat;
      })
      .sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (typeof av === 'string' && typeof bv === 'string') {
          return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
        }
        return sortAsc ? Number(av) - Number(bv) : Number(bv) - Number(av);
      });
  }, [trains, trainQuery, sourceFilter, destFilter, dateFilter, categoryFilter, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
    setPage(1);
  };

  const resetFilters = () => {
    setTrainQuery('');
    setSourceFilter('');
    setDestFilter('');
    setDateFilter('');
    setCategoryFilter('');
    setPage(1);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="relative overflow-hidden rounded-3xl">
        <RailwayImage
          photo={RAILWAY_PHOTOS.csmtPlatform}
          priority
          className="min-h-[182px]"
          showCaption
          overlayClassName="bg-gradient-to-r from-rail-navy/95 via-rail-navy/80 to-rail-blue/38"
        >
          <div className="relative z-10 flex flex-col justify-between gap-3 p-6 sm:p-8">
            <Badge variant="info" className="w-fit">
              GET /api/trains
            </Badge>
            <div>
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Train Explorer
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-200">
                Search historical train records by train number, origin, destination, date, and delay category.
              </p>
            </div>
          </div>
        </RailwayImage>
      </section>

      {source === 'demo' && (
        <StatusBanner
          variant="warning"
          title="Illustrative Historical Records (No Live Running Status)"
          description="Live train-running positions and real-time timetables are intentionally omitted. Showing clearly labelled sample historical journey summaries until GET /api/trains is connected."
        />
      )}

      {/* Authentic Indian Railways Fleet & Station Visual Reference Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { photo: RAILWAY_PHOTOS.vandeBharatArrival, label: 'Vande Bharat Express' },
          { photo: RAILWAY_PHOTOS.rajdhaniWap7, label: 'Rajdhani Express' },
          { photo: RAILWAY_PHOTOS.shatabdiExpress, label: 'Shatabdi Express' },
          { photo: RAILWAY_PHOTOS.wag12Loco, label: 'Electric Locomotives' },
          { photo: RAILWAY_PHOTOS.howrahPlatform, label: 'Indian Railway Stations' },
        ].map((item) => (
          <div
            key={item.label}
            className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card dark:border-slate-800 dark:bg-[#0B1D36]"
          >
            <RailwayImage
              photo={item.photo}
              className="h-24"
              imgClassName="group-hover:scale-105"
              overlayClassName="bg-gradient-to-t from-rail-navy/80 via-transparent to-transparent"
            >
              <span className="absolute bottom-2 left-2.5 text-[11px] font-semibold text-white">
                {item.label}
              </span>
            </RailwayImage>
          </div>
        ))}
      </section>

      {/* Filter Bar */}
      <div className="rail-card p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={trainQuery}
              onChange={(e) => {
                setTrainQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Train number or name..."
              className="rail-input pl-9"
            />
          </div>

          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            className="rail-input"
          >
            <option value="">All Sources</option>
            {uniqueSources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={destFilter}
            onChange={(e) => {
              setDestFilter(e.target.value);
              setPage(1);
            }}
            className="rail-input"
          >
            <option value="">All Destinations</option>
            {uniqueDests.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <DatePicker
            value={dateFilter}
            placeholder="Journey Date (DD-MM-YYYY)"
            ariaLabel="Filter by journey date (DD-MM-YYYY)"
            onChange={(iso) => {
              setDateFilter(iso);
              setPage(1);
            }}
          />

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rail-input"
          >
            <option value="">All Delay Categories</option>
            <option value="On Time (0–15 min)">On Time (0–15 min)</option>
            <option value="Minor (16–45 min)">Minor (16–45 min)</option>
            <option value="Moderate (46–90 min)">Moderate (46–90 min)</option>
            <option value="Severe (>90 min)">Severe (&gt;90 min)</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong>{' '}
            of {trains.length} historical train profiles
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="font-semibold text-rail-blue hover:underline dark:text-rail-cyan"
          >
            Clear filters
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rail-card overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-6">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-11 w-full" />
            ))}
          </div>
        ) : paged.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={TrainFront}
              title="No matching trains found"
              description="Try loosening your search text, station filter, journey date, or delay category."
              action={
                <button type="button" onClick={resetFilters} className="rail-btn-secondary text-xs">
                  Reset Filters
                </button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-900/50 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('train_number')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Train No. <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">Train Name</th>
                    <th className="px-4 py-3.5">Source → Destination</th>
                    <th className="px-4 py-3.5">Zone</th>
                    <th className="px-4 py-3.5">Dataset Date</th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('distance_km')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Distance <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('avg_historical_delay_min')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Avg Delay <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('on_time_rate_pct')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        On-Time % <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">Delay Category</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paged.map((t) => {
                    const thumb = getVerifiedTrainThumbnail(t.train_name);
                    return (
                    <tr
                      key={t.train_number}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono font-bold text-rail-blue dark:text-rail-cyan">
                        {t.train_number}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="relative h-10 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                            <RailwayImage
                              photo={thumb.photo}
                              className="h-full w-full"
                              alt={thumb.label}
                            />
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {t.train_name}
                            </div>
                            <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                              {formatNumber(t.journeys_analysed)} historical journeys •{' '}
                              <span
                                className={
                                  thumb.isExactFamily
                                    ? 'text-rail-blue dark:text-rail-cyan'
                                    : 'text-slate-400'
                                }
                              >
                                Photo: {thumb.label}
                              </span>
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700 dark:text-slate-300">
                        <span className="font-semibold">{t.source_code}</span> ({t.source_station}) →{' '}
                        <span className="font-semibold">{t.destination_code}</span> ({t.destination_station})
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <Badge variant="neutral">{t.zone}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-500 dark:text-slate-400">
                        {formatShortDate(t.journey_date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700 dark:text-slate-300">
                        {formatNumber(t.distance_km)} km
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-900 dark:text-white">
                        {t.avg_historical_delay_min} min
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-emerald-600 dark:text-emerald-400">
                        {t.on_time_rate_pct}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <Badge variant={CATEGORY_BADGE[t.delay_category]}>{t.delay_category}</Badge>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rail-btn-secondary px-2.5 py-1.5 text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rail-btn-secondary px-2.5 py-1.5 text-xs"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
