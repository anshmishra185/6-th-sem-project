import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  History,
  Search,
  X,
} from 'lucide-react';
import { fetchPredictionHistory } from '../services/predictionService';
import type { PredictionHistoryRecord } from '../types';
import { exportToCsv, formatDateTime, formatMinutesToHours } from '../utils/format';
import { getTodayIstIso, toIstDateKey } from '../utils/datetime';
import { DatePicker } from '../components/common/DatePicker';
import { Badge } from '../components/common/Badge';
import { RailwayImage } from '../components/common/RailwayImage';
import { StatusBanner } from '../components/common/StatusBanner';
import { EmptyState, SkeletonBlock } from '../components/common/EmptyState';
import { useToast } from '../components/common/Toast';
import { RAILWAY_PHOTOS } from '../utils/media';

type SortKey = 'created_at' | 'delay_probability' | 'estimated_delay_min';

const PAGE_SIZE = 6;

export const PredictionHistory: React.FC = () => {
  const { addToast } = useToast();
  const [records, setRecords] = useState<PredictionHistoryRecord[]>([]);
  const [source, setSource] = useState<'live' | 'demo'>('demo');
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('created_at');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<PredictionHistoryRecord | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchPredictionHistory().then((res) => {
      setRecords(res.records);
      setSource(res.source);
      setLoading(false);
    });
  }, []);

  const invalidRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const filtered = useMemo(() => {
    if (invalidRange) return [];
    return records
      .filter((r) => {
        const q = query.trim().toLowerCase();
        const matchQ =
          !q ||
          r.prediction_id.toLowerCase().includes(q) ||
          r.train_number.toLowerCase().includes(q) ||
          (r.train_name || '').toLowerCase().includes(q) ||
          r.origin.toLowerCase().includes(q) ||
          r.destination.toLowerCase().includes(q);
        const rowDate = toIstDateKey(r.created_at) ?? '';
        const matchFrom = !dateFrom || rowDate >= dateFrom;
        const matchTo = !dateTo || rowDate <= dateTo;
        const matchOutcome = !outcomeFilter || r.prediction === outcomeFilter;
        return matchQ && matchFrom && matchTo && matchOutcome;
      })
      .sort((a, b) => {
        if (sortKey === 'created_at') {
          return sortAsc
            ? a.created_at.localeCompare(b.created_at)
            : b.created_at.localeCompare(a.created_at);
        }
        return sortAsc ? a[sortKey] - b[sortKey] : b[sortKey] - a[sortKey];
      });
  }, [records, query, dateFrom, dateTo, invalidRange, outcomeFilter, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `railai-prediction-history-${getTodayIstIso()}.csv`,
      filtered.map((r) => ({ ...r })),
      [
        { key: 'prediction_id', label: 'Prediction ID' },
        { key: 'train_number', label: 'Train Number' },
        { key: 'origin', label: 'Origin' },
        { key: 'destination', label: 'Destination' },
        { key: 'prediction', label: 'Prediction Result' },
        { key: 'delay_probability', label: 'Delay Probability (%)' },
        { key: 'estimated_delay_min', label: 'Estimated Delay (min)' },
        { key: 'created_at', label: 'Timestamp' },
        { key: 'source', label: 'Data Source' },
      ]
    );
    addToast({
      type: 'success',
      title: 'CSV Exported',
      message: `Exported ${filtered.length} prediction records.`,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="relative overflow-hidden rounded-3xl">
        <RailwayImage
          photo={RAILWAY_PHOTOS.ndlsPlatform}
          priority
          className="min-h-[168px]"
          showCaption
          overlayClassName="bg-gradient-to-r from-rail-navy/95 via-rail-navy/82 to-rail-blue/42"
        >
          <div className="relative z-10 flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
            <div>
              <Badge variant="info" className="w-fit">
                GET /api/predictions
              </Badge>
              <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                Prediction History
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-200">
                Audit trail of classification and duration predictions stored via PostgreSQL / FastAPI.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!filtered.length}
              className="inline-flex w-fit items-center gap-2 rounded-xl bg-rail-cyan px-4 py-2.5 text-xs font-semibold text-rail-navy shadow-glow transition hover:bg-rail-cyan-light disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              Export CSV ({filtered.length})
            </button>
          </div>
        </RailwayImage>
      </section>

      {source === 'demo' && (
        <StatusBanner
          variant="warning"
          title="PostgreSQL History Unavailable — Showing Sample Entries"
          description="Connect GET /api/predictions in your FastAPI backend to browse persisted PostgreSQL prediction records."
        />
      )}

      {/* Filter Toolbar */}
      <div className="rail-card p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, train, station..."
              className="rail-input pl-9"
            />
          </div>
          <select
            value={outcomeFilter}
            onChange={(e) => {
              setOutcomeFilter(e.target.value);
              setPage(1);
            }}
            className="rail-input"
          >
            <option value="">All Outcomes</option>
            <option value="Delayed">Delayed</option>
            <option value="On Time">On Time</option>
          </select>
          <DatePicker
            value={dateFrom}
            maxDate={dateTo || undefined}
            placeholder="From (DD-MM-YYYY)"
            ariaLabel="Filter from date (DD-MM-YYYY)"
            onChange={(iso) => {
              setDateFrom(iso);
              setPage(1);
            }}
          />
          <DatePicker
            value={dateTo}
            minDate={dateFrom || undefined}
            placeholder="To (DD-MM-YYYY)"
            ariaLabel="Filter to date (DD-MM-YYYY)"
            onChange={(iso) => {
              setDateTo(iso);
              setPage(1);
            }}
          />
        </div>
        {(invalidRange || dateFrom || dateTo || outcomeFilter || query) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            {invalidRange ? (
              <p className="font-medium text-rose-600 dark:text-rose-400">
                Start date cannot be later than end date.
              </p>
            ) : (
              <span className="text-slate-500 dark:text-slate-400">
                Date filtering uses Asia/Kolkata (IST) calendar dates.
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setOutcomeFilter('');
                setDateFrom('');
                setDateTo('');
                setPage(1);
              }}
              className="font-semibold text-rail-blue hover:underline dark:text-rail-cyan"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>

      {/* History Table */}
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
              icon={History}
              title="No predictions match your filters"
              description="Adjust your search query, outcome selector, or date range."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-900/50 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Prediction ID</th>
                    <th className="px-4 py-3.5">Train / Journey</th>
                    <th className="px-4 py-3.5">Origin</th>
                    <th className="px-4 py-3.5">Destination</th>
                    <th className="px-4 py-3.5">Result</th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('delay_probability')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Delay Prob. <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('estimated_delay_min')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Est. Delay <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => toggleSort('created_at')}
                        className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                      >
                        Date &amp; Time <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paged.map((row) => (
                    <tr
                      key={row.prediction_id}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {row.prediction_id}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {row.train_number}
                        </div>
                        <div className="max-w-[180px] truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {row.train_name}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                        {row.origin}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                        {row.destination}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <Badge variant={row.prediction === 'On Time' ? 'success' : 'danger'} dot>
                          {row.prediction}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-900 dark:text-white">
                        {row.delay_probability}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700 dark:text-slate-300">
                        {row.estimated_delay_min} min
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-slate-500 dark:text-slate-400">
                        {formatDateTime(row.created_at)} IST
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelected(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-rail-cyan hover:text-rail-blue dark:border-slate-700 dark:text-slate-300 dark:hover:text-rail-cyan"
                        >
                          <Eye className="h-3 w-3" /> View
                        </button>
                      </td>
                    </tr>
                  ))}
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

      {/* Record Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-rail-navy/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-fade-in dark:border-slate-700 dark:bg-[#0B1D36]">
            <div className="flex items-start justify-between">
              <div>
                <Badge variant={selected.source === 'live' ? 'success' : 'demo'} dot>
                  {selected.source === 'live' ? 'PostgreSQL Record' : 'Sample Record'}
                </Badge>
                <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {selected.prediction_id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-900/60">
              <div className="flex justify-between">
                <span className="text-slate-500">Train</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selected.train_number} {selected.train_name ? `— ${selected.train_name}` : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Route</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selected.origin} → {selected.destination}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Outcome</span>
                <Badge variant={selected.prediction === 'On Time' ? 'success' : 'danger'}>
                  {selected.prediction}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Delay Probability</span>
                <span className="font-semibold">{selected.delay_probability}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Estimated Delay</span>
                <span className="font-semibold">
                  {selected.estimated_delay_min} min ({formatMinutesToHours(selected.estimated_delay_min)})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Incoming Rake</span>
                <span className="font-semibold">{selected.incoming_rake_status || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Timestamp</span>
                <span className="font-mono font-semibold">{formatDateTime(selected.created_at)} IST</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelected(null)}
              className="rail-btn-primary mt-5 w-full text-xs"
            >
              Close Details
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
