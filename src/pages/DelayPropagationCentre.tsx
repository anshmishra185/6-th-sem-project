import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  Cpu,
  FileDown,
  GitBranch,
  Lightbulb,
  Loader2,
  Network,
  Radio,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { useToast } from '../components/common/Toast';
import {
  downloadPropagationPdf,
  fetchCollectionStatus,
  fetchDownstreamImpact,
  fetchImportHistory,
  fetchPropagationModels,
  fetchPropagationNetworkGraph,
  fetchPropagationStations,
  fetchPropagationSuitability,
  fetchPropagationSummary,
  fetchTrainTimeline,
  runObservationCollection,
  syncPropagationObservations,
  uploadPropagationImportFile,
  type CollectionStatusResponse,
  type NetworkGraphResponse,
  type PropagationModelsResponse,
  type PropagationSuitabilityResponse,
  type PropagationSummaryResponse,
  type StationImpactRow,
  type TrainTimelineResponse,
} from '../services/propagationApi';

export const DelayPropagationCentre: React.FC = () => {
  const { addToast } = useToast();

  const [summary, setSummary] = useState<PropagationSummaryResponse | null>(null);
  const [models, setModels] = useState<PropagationModelsResponse | null>(null);
  const [stations, setStations] = useState<StationImpactRow[]>([]);
  const [network, setNetwork] = useState<NetworkGraphResponse | null>(null);
  const [suitability, setSuitability] = useState<PropagationSuitabilityResponse | null>(null);
  const [collection, setCollection] = useState<CollectionStatusResponse | null>(null);
  const [imports, setImports] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<TrainTimelineResponse | null>(null);
  const [downstream, setDownstream] = useState<any>(null);

  const [selectedRunKey, setSelectedRunKey] = useState<string>('');
  const [stoppingOnly, setStoppingOnly] = useState(false);
  const [stationSearch, setStationSearch] = useState('');
  const [collectDate, setCollectDate] = useState('');
  const [collectMax, setCollectMax] = useState(2);
  const [collecting, setCollecting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [lastImportReport, setLastImportReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const loadRun = useCallback(async (trainNo: string, jdate: string, stopOnly: boolean) => {
    try {
      const [tl, ds] = await Promise.all([
        fetchTrainTimeline(trainNo, jdate, stopOnly),
        fetchDownstreamImpact(trainNo, jdate),
      ]);
      setTimeline(tl);
      setDownstream(ds);
    } catch {
      setTimeline(null);
      setDownstream(null);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sum, mod, st, net, suit, col, imp] = await Promise.all([
        fetchPropagationSummary(),
        fetchPropagationModels(),
        fetchPropagationStations(true),
        fetchPropagationNetworkGraph(),
        fetchPropagationSuitability(),
        fetchCollectionStatus(),
        fetchImportHistory(),
      ]);
      setSummary(sum);
      setModels(mod);
      setStations(st.stations || []);
      setNetwork(net);
      setSuitability(suit);
      setCollection(col);
      setImports(imp.imports || []);

      const defaultRun =
        sum.runs.find((r) => r.observed_nodes > 0) || sum.runs[0];
      if (defaultRun) {
        setSelectedRunKey(`${defaultRun.train_number}|${defaultRun.journey_date}`);
        await loadRun(defaultRun.train_number, defaultRun.journey_date, stoppingOnly);
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Propagation API Unavailable',
        message: 'Could not reach /api/propagation endpoints.',
      });
    } finally {
      setLoading(false);
    }
  }, [addToast, loadRun, stoppingOnly]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await syncPropagationObservations();
      addToast({
        type: 'success',
        title: 'Observations Synced',
        message: `${res.station_entries_stored} entries (${res.observed_station_entries} observed) indexed.`,
      });
      await loadAll();
    } catch {
      addToast({ type: 'error', title: 'Sync Failed', message: 'Could not sync live RailCore observations.' });
    } finally {
      setSyncing(false);
    }
  };

  const handleRunCollector = async () => {
    setCollecting(true);
    try {
      const res = await runObservationCollection({
        journey_date: collectDate || undefined,
        max_requests: collectMax,
        reserve_credits: 50,
      });
      addToast({
        type: res.collected_count > 0 ? 'success' : 'warning',
        title: `Collector: ${res.status}`,
        message: `${res.collected_count} journey snapshot(s) collected (quota floor protected).`,
      });
      await loadAll();
    } catch {
      addToast({ type: 'error', title: 'Collection Failed', message: 'Could not run RailCore collector.' });
    } finally {
      setCollecting(false);
    }
  };

  const handleImportUpload = async (file: File | null) => {
    if (!file) return;
    setImporting(true);
    try {
      const res = await uploadPropagationImportFile(file);
      setLastImportReport(res);
      addToast({
        type: res.rows_valid > 0 ? 'success' : 'warning',
        title: `Import ${res.status}`,
        message: `Valid: ${res.rows_valid}, Rejected: ${res.rows_rejected}, Duplicates: ${res.duplicates_skipped}`,
      });
      await loadAll();
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Import Rejected',
        message: err?.response?.data?.message ?? 'Uploaded file failed schema validation.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handlePdf = async () => {
    const trainNo = selectedRunKey.split('|')[0] || '12951';
    setDownloadingPdf(true);
    try {
      const file = await downloadPropagationPdf(trainNo);
      addToast({ type: 'success', title: 'Report Downloaded', message: file });
    } catch {
      addToast({ type: 'error', title: 'PDF Failed', message: 'Could not generate Propagation PDF report.' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const liveObs = summary?.audit.live_railcore_observations;
  const reqs = summary?.audit.minimum_ml_requirements;

  const chartPoints = (timeline?.points ?? [])
    .filter((p) => p.is_observed && p.delay_minutes != null)
    .map((p) => ({
      label: p.station_code,
      seq: p.station_sequence,
      km: p.distance_km ?? p.station_sequence,
      delay: p.delay_minutes,
      change: p.delay_change_minutes ?? 0,
      station: p.station_name ?? p.station_code,
      basis: p.timing_basis ?? 'unknown',
    }));

  const transitionData = liveObs
    ? [
        { name: 'Increased (>0m)', value: liveObs.delay_increases, color: '#EF4444' },
        { name: 'Recovered (<0m)', value: liveObs.delay_decreases, color: '#10B981' },
        { name: 'Unchanged (0m)', value: liveObs.delay_unchanged, color: '#64748B' },
      ]
    : [];

  const filteredStations = stations.filter(
    (s) =>
      !stationSearch.trim() ||
      s.station_code.toLowerCase().includes(stationSearch.toLowerCase()) ||
      (s.station_name ?? '').toLowerCase().includes(stationSearch.toLowerCase())
  );

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info" dot>Phase 6 · Station-Level Analysis</Badge>
            <Badge variant="success" dot>NetworkX Graph Ready</Badge>
            <Badge variant="warning" dot>ML Status: {summary?.audit.ml_status ?? 'checking'}</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Train Delay Propagation Intelligence Centre
          </h1>
          <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-400">
            Analyses real station-to-station delay changes from verified RailCore observations and models route
            connectivity with NetworkX. Strictly separates observed propagation from unvalidated ML predictions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSync()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            Sync Live Observations
          </button>
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={() => void handlePdf()}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-60"
          >
            {downloadingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            Export Propagation PDF
          </button>
        </div>
      </div>

      {/* Mandatory Honesty Banner */}
      <StatusBanner
        variant="warning"
        title="Data Suitability Audit: Propagation ML Models Honestly Marked DATA_INSUFFICIENT"
        description={
          summary
            ? `The uploaded Kaggle 2018-2024 dataset is strictly journey-level (no station codes, sequences, or per-stop timestamps). Live RailCore DB currently has ${liveObs?.unique_observed_runs ?? 0} unique observed journey(s) and ${liveObs?.directly_reported_entries ?? 0} directly reported station timestamp(s). Minimum required for honest ML training: >= ${reqs?.min_unique_observed_journeys ?? 50} observed journeys and >= ${reqs?.min_directly_reported_station_obs ?? 500} reported observations. Zero fake ML metrics or synthetic labels are shown.`
            : 'Running mandatory dataset suitability audit...'
        }
      />

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: 'Unique Live Runs', value: liveObs?.total_unique_runs ?? 0, sub: `${liveObs?.unique_observed_runs ?? 0} actively observed` },
          { label: 'Station / Node Entries', value: liveObs?.total_station_entries ?? 0, sub: `${liveObs?.observed_station_entries ?? 0} observed w/ delay` },
          { label: 'Directly Reported', value: liveObs?.directly_reported_entries ?? 0, sub: 'timing_basis = reported' },
          { label: 'Delay Transitions', value: liveObs?.consecutive_observed_pairs ?? 0, sub: `+${liveObs?.delay_increases ?? 0} / -${liveObs?.delay_decreases ?? 0} / =${liveObs?.delay_unchanged ?? 0}` },
          { label: 'NetworkX Route Graph', value: `${network?.node_count ?? 0} nodes`, sub: `${network?.edge_count ?? 0} edges · ${network?.shared_hub_count ?? 0} hubs` },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            <p className="text-xs font-medium text-slate-500">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{loading ? '—' : k.value}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Train Journey Timeline + Transition Chart */}
      <div className="grid gap-6 xl:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <GitBranch className="h-5 w-5 text-sky-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                1. Station-to-Station Observed Delay Timeline
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedRunKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedRunKey(val);
                  const [tnum, jdate] = val.split('|');
                  void loadRun(tnum, jdate, stoppingOnly);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {(summary?.runs ?? []).map((r) => (
                  <option key={`${r.train_number}|${r.journey_date}`} value={`${r.train_number}|${r.journey_date}`}>
                    {r.train_number} · {r.journey_date} ({r.observed_nodes}/{r.total_nodes} obs)
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={stoppingOnly}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setStoppingOnly(next);
                    if (selectedRunKey) {
                      const [tnum, jdate] = selectedRunKey.split('|');
                      void loadRun(tnum, jdate, next);
                    }
                  }}
                />
                Stopping only
              </label>
            </div>
          </div>

          {chartPoints.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartPoints}>
                  <defs>
                    <linearGradient id="propDelayGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00D4FF" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#145DA0" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 11 }} unit="m" />
                  <Tooltip
                    formatter={(v: any) => [`${v} min`, 'Observed Delay']}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload
                        ? `${payload[0].payload.station} (km ${payload[0].payload.km} · ${payload[0].payload.basis})`
                        : ''
                    }
                  />
                  <Area type="monotone" dataKey="delay" stroke="#0EA5E9" strokeWidth={2} fill="url(#propDelayGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-slate-700">
              This selected journey run has no observed passed stations yet (scheduled/future run). Select a run with observed stations (e.g. 12951 · 2026-12-26).
            </div>
          )}

          {downstream && downstream.observed_points > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 p-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/20">
                <p className="flex items-center gap-1 font-bold text-rose-700 dark:text-rose-300">
                  <TrendingUp className="h-3.5 w-3.5" /> Largest Observed Delay Increases
                </p>
                <div className="mt-2 space-y-1">
                  {(downstream.largest_increases ?? []).slice(0, 4).map((e: any) => (
                    <div key={e.station_sequence} className="flex justify-between">
                      <span>{e.station_code} ({e.station_name})</span>
                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">+{e.delay_change_minutes}m</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <p className="flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300">
                  <TrendingDown className="h-3.5 w-3.5" /> Largest Observed Recoveries
                </p>
                <div className="mt-2 space-y-1">
                  {(downstream.largest_recoveries ?? []).slice(0, 4).map((e: any) => (
                    <div key={e.station_sequence} className="flex justify-between">
                      <span>{e.station_code} ({e.station_name})</span>
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">{e.delay_change_minutes}m</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-4">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-amber-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              2. Delay Change Transitions
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            <code>Delay Change = Current Station Delay − Previous Station Delay</code> (observed consecutive pairs only).
          </p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={transitionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {transitionData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-500 dark:bg-slate-800/60">
            Correlation along consecutive stations does NOT prove real-world station causation.
          </p>
        </section>
      </div>

      {/* Station Impact + NetworkX Graph */}
      <div className="grid gap-6 xl:grid-cols-12">
        <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              3. Station Impact Analysis (Observed Only)
            </h2>
            <input
              type="text"
              value={stationSearch}
              onChange={(e) => setStationSearch(e.target.value)}
              placeholder="Filter station code/name..."
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500 dark:bg-slate-800">
                <tr>
                  <th className="py-2 pr-2">Station</th>
                  <th className="py-2 pr-2">Obs</th>
                  <th className="py-2 pr-2">Reported</th>
                  <th className="py-2 pr-2">Inc / Dec</th>
                  <th className="py-2 pr-2">Avg Delay</th>
                  <th className="py-2">Complete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredStations.slice(0, 40).map((s) => (
                  <tr key={s.station_code}>
                    <td className="py-1.5 pr-2 font-semibold text-slate-900 dark:text-white">
                      {s.station_code} <span className="font-normal text-slate-500">{s.station_name}</span>
                    </td>
                    <td className="py-1.5 pr-2">{s.observed_count}</td>
                    <td className="py-1.5 pr-2">{s.reported_basis_count}</td>
                    <td className="py-1.5 pr-2 font-mono">
                      <span className="text-rose-600 dark:text-rose-400">+{s.delay_increases}</span> /{' '}
                      <span className="text-emerald-600 dark:text-emerald-400">-{s.delay_decreases}</span>
                    </td>
                    <td className="py-1.5 pr-2">{s.avg_delay_minutes != null ? `${s.avg_delay_minutes}m` : '—'}</td>
                    <td className="py-1.5">{s.data_completeness_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Network className="h-5 w-5 text-indigo-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                4. Verified NetworkX Route Graph
              </h2>
            </div>
            <Badge variant="info">{network?.graph_library ?? 'networkx'}</Badge>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl border border-slate-200/70 p-2.5 dark:border-slate-800">
              <p className="text-slate-500">Stations</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white">{network?.node_count ?? 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200/70 p-2.5 dark:border-slate-800">
              <p className="text-slate-500">Segments</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white">{network?.edge_count ?? 0}</p>
            </div>
            <div className="rounded-xl border border-slate-200/70 p-2.5 dark:border-slate-800">
              <p className="text-slate-500">Shared Hubs</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white">{network?.shared_hub_count ?? 0}</p>
            </div>
          </div>
          <div className="space-y-1.5 text-xs">
            <p className="font-semibold text-slate-700 dark:text-slate-300">Multi-Train Shared Hubs (verified schedules)</p>
            {(network?.shared_hubs ?? []).length > 0 ? (
              <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {network?.shared_hubs.map((h) => (
                  <div key={h.station_code} className="flex items-center justify-between py-1.5">
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white">{h.station_code}</span>{' '}
                      <span className="text-slate-500">{h.station_name}</span>
                    </div>
                    <Badge variant="neutral">{h.trains.join(', ')}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-500">No shared hubs across stored schedules yet.</p>
            )}
          </div>
        </section>
      </div>

      {/* Honest ML / SHAP / Reliability Status Cards */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Cpu className="h-4 w-4 text-sky-500" /> Propagation ML Models
            </div>
            <Badge variant="warning">DATA_INSUFFICIENT</Badge>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            CatBoost, XGBoost, and LightGBM propagation regressors are registered in <code>propagation_model_metadata</code>{' '}
            and remain honestly untrained until sufficient multi-journey station data exists. Existing 6 general models are untouched.
          </p>
          <p className="text-[11px] font-mono text-slate-500">
            Models registered: {models?.models.length ?? 3} · Progress: {reqs?.current_observed_journeys ?? 0}/{reqs?.min_unique_observed_journeys ?? 50} journeys
          </p>
          <Link to="/models" className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400">
            View 6 Trained General Models <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Lightbulb className="h-4 w-4 text-amber-500" /> Propagation SHAP XAI
            </div>
            <Badge variant="warning">DATA_INSUFFICIENT</Badge>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Global &amp; local SHAP explanations for propagation require trained propagation regressors. SHAP describes model behaviour, not real-world causation.
          </p>
          <Link to="/explainability" className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400">
            Open Existing SHAP Centre <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-500" /> Conformal Reliability
            </div>
            <Badge variant="warning">DATA_INSUFFICIENT</Badge>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            80% / 90% / 95% split conformal prediction intervals require held-out multi-journey residuals from trained propagation models.
          </p>
          <Link to="/reliability" className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400">
            Open Existing Reliability Centre <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Data Recovery: 10-Metric Suitability + Collector + Historical Importer */}
      <div className="grid gap-6 xl:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              5. Data Suitability (10 Checks)
            </h2>
            <Badge variant={suitability?.eligible_for_training ? 'success' : 'warning'} dot>
              {suitability?.lifecycle_state ?? 'CHECKING'}
            </Badge>
          </div>
          {suitability && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['Total Unique Journeys', suitability.total_unique_journeys],
                  ['Valid Observed Journeys', suitability.valid_observed_journeys],
                  ['Total Station Obs', suitability.total_station_observations],
                  ['Valid Reported Timings', suitability.valid_reported_timings],
                  ['Missing Timestamps', suitability.missing_station_timestamps],
                  ['Duplicates Skipped', suitability.duplicate_observations_skipped],
                  ['Incomplete Journeys', suitability.incomplete_journeys],
                  ['Eligible Training Pairs', suitability.eligible_training_records],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-lg border border-slate-200/70 p-2 dark:border-slate-800">
                    <p className="text-[11px] text-slate-500">{label}</p>
                    <p className="font-bold text-slate-900 dark:text-white">{val}</p>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span>Journeys Progress</span>
                  <span className="font-mono">
                    {suitability.remaining_data_requirements.current_observed_journeys} / {suitability.remaining_data_requirements.min_unique_observed_journeys}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full bg-sky-500"
                    style={{
                      width: `${Math.min(100, (suitability.remaining_data_requirements.current_observed_journeys / suitability.remaining_data_requirements.min_unique_observed_journeys) * 100)}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px]">
                  <span>Reported Timings Progress</span>
                  <span className="font-mono">
                    {suitability.remaining_data_requirements.current_reported_observations} / {suitability.remaining_data_requirements.min_directly_reported_observations}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full bg-amber-500"
                    style={{
                      width: `${Math.min(100, (suitability.remaining_data_requirements.current_reported_observations / suitability.remaining_data_requirements.min_directly_reported_observations) * 100)}%`,
                    }}
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Freshness: <strong>{suitability.data_freshness.status}</strong> · Last: {suitability.data_freshness.latest_retrieved_at_ist ?? '—'}
              </p>
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radio className="h-5 w-5 text-emerald-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                6. Quota-Safe Collector &amp; Historical CSV/JSON Import
              </h2>
            </div>
            <Badge variant={collection?.provider_configured ? 'success' : 'warning'}>
              {collection?.provider_key ?? 'railcore'}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
            <input
              type="date"
              value={collectDate}
              onChange={(e) => setCollectDate(e.target.value)}
              title="Journey start date (blank = yesterday IST)"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={collectMax}
              onChange={(e) => setCollectMax(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
            >
              {[1, 2, 3, 5].map((n) => (
                <option key={n} value={n}>Max {n} API call(s)</option>
              ))}
            </select>
            <button
              type="button"
              disabled={collecting}
              onClick={() => void handleRunCollector()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {collecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
              Run Quota-Safe Collector
            </button>
            <span className="text-[11px] text-slate-500">
              Attempts: {collection?.total_attempts ?? 0} · Reserve floor: 50 credits
            </span>
          </div>

          <div className="space-y-2 rounded-xl border border-dashed border-slate-300 p-3 text-xs dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                <Upload className="h-4 w-4 text-sky-500" />
                Import Station-Level CSV / JSON Dataset
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-700">
                {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Upload &amp; Validate
                <input
                  type="file"
                  accept=".csv,.json"
                  className="hidden"
                  onChange={(e) => {
                    void handleImportUpload(e.target.files?.[0] ?? null);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-500">
              Required columns: <code>train_number</code>, <code>journey_date</code>, <code>station_code</code>, <code>station_sequence</code> + timestamps/delays. Journey-level Kaggle CSV is rejected cleanly.
            </p>
            {lastImportReport && (
              <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                Last import ({lastImportReport.filename}): {lastImportReport.status} — {lastImportReport.rows_valid} valid, {lastImportReport.rows_rejected} rejected, {lastImportReport.duplicates_skipped} duplicates.
              </p>
            )}
            {imports.length > 0 && (
              <p className="text-[11px] text-slate-500">
                Total import audit records: {imports.length} (latest: {imports[0].filename} · {imports[0].status}).
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
