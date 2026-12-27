import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Clock,
  CloudRain,
  Database,
  Droplets,
  ExternalLink,
  FileDown,
  Loader2,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Thermometer,
  TrainFront,
  Wind,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { useToast } from '../components/common/Toast';
import {
  checkLiveMLCompatibility,
  downloadLiveRailwayPdf,
  fetchLiveFreshness,
  fetchLiveProviders,
  fetchLiveSchedule,
  fetchLiveStations,
  fetchLiveTrainStatus,
  fetchLiveWeather,
  fetchStationInfo,
  searchLiveTrains,
  verifyRailwayProvider,
  type LiveCompatibilityResult,
  type LiveFreshnessResponse,
  type LiveProvidersResponse,
  type LiveRunningStatus,
  type LiveStationSummary,
  type LiveWeatherPayload,
} from '../services/liveRailwayApi';

const badgeVariantForStatus = (status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' => {
  const s = (status || '').toUpperCase();
  if (s === 'CONNECTED' || s === 'FRESH' || s === 'CACHED_FRESH') return 'success';
  if (s === 'STALE' || s === 'NOT_CONFIGURED' || s === 'DISCONNECTED') return 'warning';
  if (s === 'AUTHENTICATION_FAILED' || s === 'RATE_LIMITED' || s === 'CONNECTION_FAILED' || s === 'INVALID_RESPONSE' || s === 'PROVIDER_UNAVAILABLE' || s === 'ERROR' || s === 'EXPIRED') return 'danger';
  return 'neutral';
};

export const LiveRailwayCentre: React.FC = () => {
  const { addToast } = useToast();

  const [providers, setProviders] = useState<LiveProvidersResponse | null>(null);
  const [freshness, setFreshness] = useState<LiveFreshnessResponse | null>(null);
  const [stations, setStations] = useState<LiveStationSummary[]>([]);
  const [selectedStation, setSelectedStation] = useState<string>('NDLS');
  const [weather, setWeather] = useState<LiveWeatherPayload | null>(null);
  const [stationBoard, setStationBoard] = useState<any>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const [trainQuery, setTrainQuery] = useState('12951');
  const [journeyDate, setJourneyDate] = useState('');
  const [trainSearchRes, setTrainSearchRes] = useState<any>(null);
  const [statusRes, setStatusRes] = useState<{ available?: boolean; message?: string; status?: LiveRunningStatus | null } | null>(null);
  const [scheduleRes, setScheduleRes] = useState<any>(null);
  const [trainLoading, setTrainLoading] = useState(false);

  const [compatRes, setCompatRes] = useState<LiveCompatibilityResult | null>(null);
  const [compatLoading, setCompatLoading] = useState(false);
  const [verifyingProvider, setVerifyingProvider] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [initLoading, setInitLoading] = useState(true);

  const loadWeatherAndStation = useCallback(async (code: string, forceRefresh = false) => {
    setWeatherLoading(true);
    try {
      const [w, sInfo] = await Promise.all([
        fetchLiveWeather(code, forceRefresh),
        fetchStationInfo(code),
      ]);
      setWeather(w);
      setStationBoard(sInfo);
      const fresh = await fetchLiveFreshness();
      setFreshness(fresh);
    } catch {
      addToast({ type: 'error', title: 'Station Weather Error', message: `Failed to retrieve weather for ${code}.` });
    } finally {
      setWeatherLoading(false);
    }
  }, [addToast]);

  const loadInitial = useCallback(async () => {
    setInitLoading(true);
    try {
      const [prov, fresh, st] = await Promise.all([
        fetchLiveProviders(),
        fetchLiveFreshness(),
        fetchLiveStations(),
      ]);
      setProviders(prov);
      setFreshness(fresh);
      setStations(st.stations || []);
      await loadWeatherAndStation('NDLS', false);
    } catch {
      addToast({ type: 'error', title: 'Live API Error', message: 'Unable to reach /api/live endpoints.' });
    } finally {
      setInitLoading(false);
    }
  }, [addToast, loadWeatherAndStation]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleTrainLookup = async (forceRefresh = false) => {
    const clean = trainQuery.trim();
    if (!clean) return;
    setTrainLoading(true);
    try {
      const searchPromise = searchLiveTrains(clean, journeyDate || undefined);
      const isNum = /^\d{4,5}$/.test(clean);
      const [sRes, stRes, scRes] = await Promise.all([
        searchPromise,
        isNum ? fetchLiveTrainStatus(clean, forceRefresh, journeyDate || undefined) : Promise.resolve(null),
        isNum ? fetchLiveSchedule(clean) : Promise.resolve(null),
      ]);
      setTrainSearchRes(sRes);
      setStatusRes(stRes);
      setScheduleRes(scRes);
      const fresh = await fetchLiveFreshness();
      setFreshness(fresh);
    } catch {
      addToast({ type: 'error', title: 'Train Lookup Failed', message: 'Check train number format (4-5 digits).' });
    } finally {
      setTrainLoading(false);
    }
  };

  const handleCompatibilityCheck = async () => {
    setCompatLoading(true);
    try {
      const liveContext: Record<string, any> = {};
      if (statusRes?.status?.train_number) liveContext.train_number = statusRes.status.train_number;
      else if (/^\d{4,5}$/.test(trainQuery.trim())) liveContext.train_number = trainQuery.trim();
      if (weather?.available) {
        liveContext.temperature_c = weather.temperature_c;
        liveContext.precipitation_mm = weather.precipitation_mm;
        liveContext.wind_speed_kmh = weather.wind_speed_kmh;
      }
      const res = await checkLiveMLCompatibility(liveContext, {});
      setCompatRes(res);
    } catch {
      addToast({ type: 'error', title: 'Compatibility Check Failed', message: 'Could not verify ML feature schema.' });
    } finally {
      setCompatLoading(false);
    }
  };

  const handleVerifyProvider = async () => {
    setVerifyingProvider(true);
    try {
      const prov = await verifyRailwayProvider();
      setProviders(prov);
      addToast({
        type: prov.railway_connected ? 'success' : 'warning',
        title: `Railway Provider: ${prov.railway_status}`,
        message:
          prov.railway_missing_env_vars && prov.railway_missing_env_vars.length > 0
            ? `Missing in backend/.env: ${prov.railway_missing_env_vars.join(', ')}`
            : prov.providers?.[0]?.message ?? 'Connection check completed.',
      });
    } catch {
      addToast({ type: 'error', title: 'Verification Failed', message: 'Could not reach /api/live/providers/verify.' });
    } finally {
      setVerifyingProvider(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const file = await downloadLiveRailwayPdf();
      addToast({ type: 'success', title: 'Report Downloaded', message: file });
    } catch {
      addToast({ type: 'error', title: 'PDF Export Failed', message: 'Could not generate Live Railway Data PDF.' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info" dot>Phase 5 · Live Data Connector</Badge>
            <Badge variant={badgeVariantForStatus(providers?.railway_status ?? '')} dot>
              Railway Feed: {providers?.railway_status ?? 'checking'}
            </Badge>
            <Badge variant={providers?.weather_connected ? 'success' : 'warning'} dot>
              Open-Meteo Weather: {providers?.weather_status ?? 'checking'}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Live Railway &amp; Weather Data Centre
          </h1>
          <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-400">
            Integrates verified external data sources with strict honesty: real-time station weather via keyless{' '}
            <span className="font-semibold text-sky-600 dark:text-sky-400">Open-Meteo</span> and authorised
            railway provider adapters without scraping NTES/IRCTC or fabricating train positions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={verifyingProvider}
            onClick={() => void handleVerifyProvider()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {verifyingProvider ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />}
            Verify Connection
          </button>
          <button
            type="button"
            onClick={() => void loadInitial()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${initLoading ? 'animate-spin' : ''}`} />
            Refresh Status
          </button>
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-60"
          >
            {downloadingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            Download Live Data Report PDF
          </button>
        </div>
      </div>

      {/* Honest railway provider notice */}
      {!providers?.railway_connected && (
        <StatusBanner
          variant={
            providers?.railway_status === 'AUTHENTICATION_FAILED' || providers?.railway_status === 'RATE_LIMITED'
              ? 'danger'
              : 'warning'
          }
          title={
            providers?.railway_status === 'AUTHENTICATION_FAILED'
              ? 'Railway Provider Authentication Failed (AUTHENTICATION_FAILED)'
              : providers?.railway_status === 'RATE_LIMITED'
                ? 'Railway Provider Rate Limit Reached (RATE_LIMITED)'
                : providers?.railway_status === 'DISCONNECTED'
                  ? 'Railway Provider Disconnected (DISCONNECTED)'
                  : 'Authorised Live Railway Feed Not Configured (NOT_CONFIGURED)'
          }
          description={
            providers?.railway_missing_env_vars && providers.railway_missing_env_vars.length > 0
              ? `Missing in backend/.env: ${providers.railway_missing_env_vars.join(', ')}. ${providers.railway_configuration_hint ?? ''} Open-Meteo weather remains LIVE below.`
              : (providers?.providers?.[0]?.message ??
                'Configure RAILWAY_PROVIDER and authorised API credentials in backend/.env, then restart FastAPI.')
          }
        />
      )}

      {/* Grid: Panel 1+2+5 (Train Search / Running Status / Schedule) & Panel 6 (Real Live Weather) */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Live Train Search + Running Status + Schedule */}
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrainFront className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                1. Live Train Search, Running Status &amp; Schedule
              </h2>
            </div>
            <Badge variant={badgeVariantForStatus(providers?.railway_status ?? 'NOT_CONFIGURED')}>
              {providers?.railway_status ?? 'DISCONNECTED'}
            </Badge>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={trainQuery}
                onChange={(e) => setTrainQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleTrainLookup(false)}
                placeholder="Enter 4–5 digit train number (e.g. 12951) or train name"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <input
              type="date"
              value={journeyDate}
              onChange={(e) => setJourneyDate(e.target.value)}
              title="Optional journey start date (defaults to today)"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              disabled={trainLoading}
              onClick={() => void handleTrainLookup(false)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-sky-600 dark:hover:bg-sky-700"
            >
              {trainLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Query Live API
            </button>
            <button
              type="button"
              disabled={trainLoading}
              onClick={() => void handleTrainLookup(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4" />
              Force Refresh
            </button>
          </div>

          {statusRes?.status ? (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {statusRes.status.train_number} — {statusRes.status.train_name ?? 'Unnamed'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Source: {statusRes.status.data_source}
                    {statusRes.status.request_id ? ` · Req: ${statusRes.status.request_id}` : ''}
                    {statusRes.status.credits_remaining != null ? ` · Credits: ${statusRes.status.credits_remaining}` : ''}
                    {statusRes.status.speed_kmph != null ? ` · Speed: ${statusRes.status.speed_kmph} km/h` : ''}
                    {statusRes.status.progress_percent != null ? ` · Progress: ${statusRes.status.progress_percent.toFixed(1)}%` : ''}
                  </p>
                </div>
                <Badge variant={badgeVariantForStatus(statusRes.status.freshness_status)}>
                  {statusRes.status.is_live ? 'LIVE' : 'CACHED'} · {statusRes.status.freshness_status}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-lg bg-white p-2.5 dark:bg-slate-900">
                  <p className="text-slate-500">Current Station</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {statusRes.status.current_station_name ?? statusRes.status.current_station_code ?? '—'}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-2.5 dark:bg-slate-900">
                  <p className="text-slate-500">Reported Delay</p>
                  <p className="font-semibold text-amber-600 dark:text-amber-400">
                    {statusRes.status.reported_delay_minutes != null ? `${statusRes.status.reported_delay_minutes} min` : '—'}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-2.5 dark:bg-slate-900">
                  <p className="text-slate-500">Scheduled Dep / Arr</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {statusRes.status.scheduled_departure ?? '—'} / {statusRes.status.scheduled_arrival ?? '—'}
                  </p>
                </div>
                <div className="rounded-lg bg-white p-2.5 dark:bg-slate-900">
                  <p className="text-slate-500">Actual Dep / Est Arr</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {statusRes.status.actual_departure ?? '—'} / {statusRes.status.estimated_arrival ?? '—'}
                  </p>
                </div>
              </div>
              {statusRes.status.latitude != null && statusRes.status.longitude != null && (
                <p className="text-[11px] text-slate-500">
                  Live Position: {statusRes.status.latitude.toFixed(4)}, {statusRes.status.longitude.toFixed(4)}
                  {statusRes.status.confidence ? ` · Confidence: ${statusRes.status.confidence}` : ''}
                  {statusRes.status.last_reported_station ? ` · Prev: ${statusRes.status.last_reported_station}` : ''}
                  {statusRes.status.next_station ? ` · Next: ${statusRes.status.next_station}` : ''}
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {trainSearchRes?.message ??
                  statusRes?.message ??
                  'Live train running status and schedule will appear here once an authorised provider key is configured in backend/.env.'}
              </p>
              {(trainSearchRes?.error_code || statusRes?.status) && trainSearchRes?.error_code && (
                <p className="mt-1 font-mono text-[11px] text-amber-700 dark:text-amber-300">
                  Error Code: {trainSearchRes.error_code} · Status: {trainSearchRes.provider_status}
                </p>
              )}
              {trainSearchRes?.configuration_hint && (
                <p className="mt-1 text-slate-500 dark:text-slate-400">
                  Config: {trainSearchRes.configuration_hint}
                </p>
              )}
              <p className="mt-1">
                Scheduled, Actual, Estimated, and AI-Predicted timings are kept strictly separate. Zero mock trains returned.
              </p>
              {scheduleRes?.message && <p className="mt-1 text-amber-700 dark:text-amber-300">Schedule: {scheduleRes.message}</p>}
            </div>
          )}

          {trainSearchRes?.results && trainSearchRes.results.length > 0 && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/40">
              <p className="font-bold text-slate-900 dark:text-white">
                Search Results ({trainSearchRes.results.length}) · Source: {trainSearchRes.data_source}
              </p>
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {trainSearchRes.results.slice(0, 10).map((t: any) => (
                  <button
                    key={t.train_number}
                    type="button"
                    onClick={() => setTrainQuery(t.train_number)}
                    className="flex w-full items-center justify-between py-1.5 text-left hover:text-sky-600 dark:hover:text-sky-400"
                  >
                    <span className="font-semibold">
                      {t.train_number} — {t.train_name ?? 'Unnamed'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {t.source_station ?? '—'} → {t.destination_station ?? '—'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {scheduleRes?.schedule?.stops && scheduleRes.schedule.stops.length > 0 && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/60">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="font-bold text-slate-900 dark:text-white">
                  Schedule: {scheduleRes.schedule.train_number} {scheduleRes.schedule.train_name ?? ''}
                </p>
                <span className="text-slate-500">
                  {scheduleRes.schedule.stops.length} stops · Source: {scheduleRes.schedule.data_source}
                  {scheduleRes.schedule.request_id ? ` · Req: ${scheduleRes.schedule.request_id}` : ''}
                </span>
              </div>
              <div className="max-h-56 overflow-y-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500 dark:bg-slate-800">
                    <tr>
                      <th className="py-1.5 pr-2">#</th>
                      <th className="py-1.5 pr-2">Station</th>
                      <th className="py-1.5 pr-2">Arr</th>
                      <th className="py-1.5 pr-2">Dep</th>
                      <th className="py-1.5 pr-2">Day</th>
                      <th className="py-1.5">Dist (km)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {scheduleRes.schedule.stops.map((st: any) => (
                      <tr key={`${st.stop_sequence}-${st.station_code}`}>
                        <td className="py-1 pr-2 text-slate-500">{st.stop_sequence}</td>
                        <td className="py-1 pr-2 font-medium text-slate-900 dark:text-white">
                          {st.station_name ?? st.station_code} ({st.station_code})
                        </td>
                        <td className="py-1 pr-2">{st.scheduled_arrival ?? '—'}</td>
                        <td className="py-1 pr-2">{st.scheduled_departure ?? '—'}</td>
                        <td className="py-1 pr-2">{st.day_number ?? '—'}</td>
                        <td className="py-1">{st.distance_km ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Live Delay Monitoring Snapshot */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Radio className="h-3.5 w-3.5 text-amber-500" />
              Live Delay Monitoring Snapshot
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Stored live train status records:{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {freshness?.railway_status_cache.stored_records ?? 0}
              </span>{' '}
              · Station board events:{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {freshness?.railway_status_cache.stored_station_events ?? 0}
              </span>{' '}
              · Cached schedules:{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {freshness?.railway_status_cache.stored_schedules ?? 0}
              </span>
            </p>
          </div>
        </section>

        {/* Panel 6: Real Live Station Weather (Open-Meteo) */}
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 xl:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CloudRain className="h-5 w-5 text-sky-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                2. Real Live Station Weather
              </h2>
            </div>
            <Badge variant={weather?.is_live ? 'success' : badgeVariantForStatus(weather?.freshness_status ?? 'unavailable')} dot>
              {weather?.is_live ? 'LIVE · Open-Meteo' : weather?.freshness_status ?? 'unavailable'}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedStation}
              onChange={(e) => {
                setSelectedStation(e.target.value);
                void loadWeatherAndStation(e.target.value, false);
              }}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {stations.map((st) => (
                <option key={st.station_code} value={st.station_code}>
                  {st.station_code} — {st.station_name} ({st.zone})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={weatherLoading}
              onClick={() => void loadWeatherAndStation(selectedStation, true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {weather?.available ? (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between rounded-xl bg-gradient-to-br from-sky-50 to-slate-50 p-4 dark:from-sky-950/40 dark:to-slate-800/60">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    {weather.station_name} ({weather.station_code})
                  </p>
                  <p className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">
                    {weather.temperature_c != null ? `${weather.temperature_c.toFixed(1)} °C` : '—'}
                  </p>
                  <p className="text-xs font-medium text-sky-700 dark:text-sky-300">
                    {weather.condition_label ?? 'Condition unavailable'}
                  </p>
                </div>
                <div className="text-right text-[11px] text-slate-500">
                  <p className="flex items-center justify-end gap-1">
                    <MapPin className="h-3 w-3" />
                    {weather.latitude?.toFixed(3)}, {weather.longitude?.toFixed(3)}
                  </p>
                  <p className="mt-1">Retrieved: {weather.retrieved_at_ist ?? '—'}</p>
                  <p>Source: {weather.provider}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl border border-slate-200/70 p-2.5 dark:border-slate-800">
                  <div className="flex items-center gap-1 text-slate-500"><Thermometer className="h-3.5 w-3.5" />Feels</div>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">
                    {weather.apparent_temperature_c != null ? `${weather.apparent_temperature_c.toFixed(1)} °C` : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/70 p-2.5 dark:border-slate-800">
                  <div className="flex items-center gap-1 text-slate-500"><Droplets className="h-3.5 w-3.5" />Humidity</div>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">
                    {weather.relative_humidity_pct != null ? `${weather.relative_humidity_pct.toFixed(0)}%` : '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/70 p-2.5 dark:border-slate-800">
                  <div className="flex items-center gap-1 text-slate-500"><Wind className="h-3.5 w-3.5" />Wind</div>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">
                    {weather.wind_speed_kmh != null ? `${weather.wind_speed_kmh.toFixed(1)} km/h` : '—'}
                  </p>
                </div>
              </div>

              <p className="rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                {weather.ml_schema_note} {weather.attribution ? `· ${weather.attribution}` : ''}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700">
              {weather?.message ?? 'Live weather observation currently unavailable.'}
            </div>
          )}

          {stationBoard?.live_board_message && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Station board: {stationBoard.live_board_message}
            </p>
          )}
        </section>
      </div>

      {/* Panel 9: Live AI Prediction Compatibility Gate */}
      <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-indigo-500" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                3. Live AI Prediction Compatibility Gate (Zero-Fabrication Guard)
              </h2>
              <p className="text-xs text-slate-500">
                Checks exact 40-feature schema compatibility before calling CatBoost, XGBoost, or LightGBM.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={compatLoading}
              onClick={() => void handleCompatibilityCheck()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {compatLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Activity className="h-3.5 w-3.5" />}
              Run 40-Feature Audit
            </button>
            <Link
              to="/predict"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Full Forecast Form <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/reliability"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Reliability Centre <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/explainability"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              SHAP XAI <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {compatRes && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-slate-700 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={compatRes.compatible ? 'success' : 'warning'}>
                {compatRes.compatible ? 'Compatible' : 'Incomplete Vector — Blocked'}
              </Badge>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Present: {compatRes.present_feature_count} / {compatRes.required_feature_count}
              </span>
              <span className="text-amber-700 dark:text-amber-300">
                Missing: {compatRes.missing_feature_count}
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-300">{compatRes.reason}</p>
            {compatRes.non_model_weather_fields_ignored.length > 0 && (
              <p className="text-slate-500">
                Non-schema live weather fields excluded from model input:{' '}
                <code>{compatRes.non_model_weather_fields_ignored.join(', ')}</code>
              </p>
            )}
            {compatRes.missing_features.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {compatRes.missing_features.slice(0, 18).map((f) => (
                  <span
                    key={f}
                    className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[10px] text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    {f}
                  </span>
                ))}
                {compatRes.missing_features.length > 18 && (
                  <span className="text-[10px] text-slate-500">
                    +{compatRes.missing_features.length - 18} more
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Panel 7 & 8: Data Source Status Matrix & Freshness Monitoring */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 lg:col-span-8">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              4. Audited Data Providers &amp; Connection Status
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3 font-semibold">Provider</th>
                  <th className="py-2 pr-3 font-semibold">Type</th>
                  <th className="py-2 pr-3 font-semibold">Auth</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {(providers?.providers ?? []).map((p) => (
                  <tr key={p.source_key}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-1.5">
                        {p.display_name}
                        {p.docs_url && (
                          <a
                            href={p.docs_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sky-500 hover:text-sky-600"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 uppercase text-slate-500">{p.source_type}</td>
                    <td className="py-2.5 pr-3">{p.auth_required ? 'Key' : 'Keyless'}</td>
                    <td className="py-2.5 pr-3">
                      <Badge variant={badgeVariantForStatus(p.status)} dot>
                        {p.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-slate-600 dark:text-slate-400">{p.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 lg:col-span-4">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-emerald-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              5. Data Freshness Monitoring
            </h2>
          </div>
          {freshness ? (
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">Railway Cache</span>
                  <Badge variant={badgeVariantForStatus(freshness.railway_status_cache.freshness_status)}>
                    {freshness.railway_status_cache.freshness_status}
                  </Badge>
                </div>
                <p className="mt-1 text-slate-500">
                  TTL: {freshness.policies.railway_cache_ttl_seconds}s · Stale: {freshness.policies.railway_stale_after_seconds}s
                </p>
                <p className="text-slate-500">
                  Records: {freshness.railway_status_cache.stored_records} · Last: {freshness.railway_status_cache.latest_retrieved_at_ist ?? 'None'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">Weather Cache</span>
                  <Badge variant={badgeVariantForStatus(freshness.weather_cache.freshness_status)}>
                    {freshness.weather_cache.freshness_status}
                  </Badge>
                </div>
                <p className="mt-1 text-slate-500">
                  TTL: {freshness.policies.weather_cache_ttl_seconds}s · Station: {freshness.weather_cache.latest_station_code ?? '—'}
                </p>
                <p className="text-slate-500">
                  Observations: {freshness.weather_cache.stored_observations} · Last: {freshness.weather_cache.latest_retrieved_at_ist ?? 'None'}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Loading freshness metrics…</p>
          )}
        </section>
      </div>
    </div>
  );
};
