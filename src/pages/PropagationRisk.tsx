import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  FlaskConical,
  GitBranch,
  Info,
  Network,
  TrainFront,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PredictionForm } from '../components/forms/PredictionForm';
import { PropagationNetworkVisual } from '../components/modules';
import { Badge } from '../components/common/Badge';
import { StatusBanner } from '../components/common/StatusBanner';
import { ChartCard } from '../components/charts/ChartCard';
import { EmptyState } from '../components/common/EmptyState';
import { CircularGauge } from '../components/charts/CircularGauge';
import { useToast } from '../components/common/Toast';
import { getTodayIstIso } from '../utils/datetime';
import { fetchAnalytics } from '../services/analyticsService';
import {
  getIllustrativePropagationPreview,
  predictPropagationRisk,
} from '../services/predictionService';
import { fetchPropagationNetwork } from '../services/intelligenceService';
import type {
  AnalyticsResponse,
  ClassificationRequest,
  PropagationNetworkResponse,
  PropagationNode,
  PropagationRiskResponse,
  RiskLevel,
} from '../types';

const RISK_STYLE: Record<
  RiskLevel,
  { badge: 'success' | 'warning' | 'danger'; color: string; bg: string }
> = {
  Low: { badge: 'success', color: '#22C55E', bg: 'bg-emerald-500/15' },
  Medium: { badge: 'warning', color: '#F59E0B', bg: 'bg-amber-500/15' },
  High: { badge: 'danger', color: '#EF4444', bg: 'bg-rose-500/15' },
};

const EDGE_LABEL: Record<string, string> = {
  shared_rake: 'Shared Rake',
  consecutive_event: 'Consecutive Event',
  operational_link: 'Operational Link',
};

export const PropagationRisk: React.FC = () => {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [network, setNetwork] = useState<PropagationNetworkResponse | null>(null);
  const [selectedNode, setSelectedNode] = useState<PropagationNode | null>(null);
  const [riskFilter, setRiskFilter] = useState<'All' | RiskLevel>('All');
  const [result, setResult] = useState<PropagationRiskResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalytics().then(setAnalytics);
    fetchPropagationNetwork().then((net) => {
      setNetwork(net);
      setSelectedNode(net.nodes.find((n) => n.id === 'T12394') || net.nodes[0] || null);
    });
  }, []);

  const handleSubmit = async (values: ClassificationRequest) => {
    setLoading(true);
    setError(null);
    const res = await predictPropagationRisk(values);
    setLoading(false);

    if (res.data) {
      setResult(res.data);
      addToast({
        type: 'info',
        title: 'Risk Assessment Received',
        message: `Risk category: ${res.data.risk_level}`,
      });
    } else {
      setResult(null);
      setError(res.error);
      addToast({
        type: 'warning',
        title: 'Experimental Endpoint Unavailable',
        message: 'Connect a trained propagation model in FastAPI to evaluate real downstream risk.',
      });
    }
  };

  const handlePreview = () => {
    const todayIst = getTodayIstIso();
    setResult(
      getIllustrativePropagationPreview({
        departure_date: todayIst,
        train_number: '12394',
        origin_station: 'NDLS',
        destination_station: 'PNBE',
        departure_hour: 17,
        distance_km: 1004,
        scheduled_stops: 9,
        day_of_week: 'Friday',
        month: Number(todayIst.slice(5, 7)),
        zone: 'ECR',
        incoming_rake_status: 'Delayed (30-60m)',
        incoming_rake_delay_min: 35,
        season: 'Winter',
      })
    );
  };

  const nodeMap = new Map((network?.nodes || []).map((n) => [n.id, n]));
  const visibleEdges = (network?.edges || []).filter(
    (e) => riskFilter === 'All' || e.risk === riskFilter
  );
  const selectedEdges = selectedNode
    ? (network?.edges || []).filter(
        (e) => e.source === selectedNode.id || e.target === selectedNode.id
      )
    : [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Module 04 Authentic Multi-Track Junction Visual Identity */}
      <PropagationNetworkVisual
        badges={
          <>
            <Badge variant="experimental" dot>
              Experimental Graph Analysis
            </Badge>
            <Badge variant="info">NetworkX • PyTorch Geometric GNN</Badge>
          </>
        }
      />

      <StatusBanner
        variant="info"
        title="Scientific Integrity Notice — Experimental Topology Only"
        description="The initial journey-level dataset is NOT sufficient proof of actual train-to-train delay propagation. This graph displays conceptual relationships and incoming-rake proxies only; verified propagation requires linked station-event timestamps, rake IDs, and trained GNN/GAT models."
      />

      {/* Interactive SVG Railway Propagation Network Graph */}
      {network && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <ChartCard
              title="Interactive Railway Network Graph"
              subtitle="Click any train or station node to inspect connected services and relationship type"
              action={
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['All', 'Low', 'Medium', 'High'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setRiskFilter(level)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        riskFilter === level
                          ? 'bg-rail-blue text-white dark:bg-rail-cyan dark:text-rail-navy'
                          : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-white/5'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-[#050B18] p-2 dark:border-slate-800">
                <svg
                  viewBox="0 0 840 385"
                  className="h-auto w-full select-none"
                  role="img"
                  aria-label="Interactive experimental railway propagation network graph"
                >
                  <defs>
                    <pattern
                      id="netGrid"
                      width="32"
                      height="32"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M 32 0 L 0 0 0 32"
                        fill="none"
                        stroke="rgba(0,212,255,0.06)"
                        strokeWidth="1"
                      />
                    </pattern>
                    <marker
                      id="arrowLow"
                      markerWidth="8"
                      markerHeight="8"
                      refX="22"
                      refY="4"
                      orient="auto"
                    >
                      <path d="M0,1 L7,4 L0,7 Z" fill="#22C55E" />
                    </marker>
                    <marker
                      id="arrowMed"
                      markerWidth="8"
                      markerHeight="8"
                      refX="22"
                      refY="4"
                      orient="auto"
                    >
                      <path d="M0,1 L7,4 L0,7 Z" fill="#F59E0B" />
                    </marker>
                    <marker
                      id="arrowHigh"
                      markerWidth="8"
                      markerHeight="8"
                      refX="22"
                      refY="4"
                      orient="auto"
                    >
                      <path d="M0,1 L7,4 L0,7 Z" fill="#EF4444" />
                    </marker>
                  </defs>

                  <rect width="840" height="385" fill="url(#netGrid)" />

                  {/* Edges */}
                  {visibleEdges.map((edge) => {
                    const src = nodeMap.get(edge.source);
                    const tgt = nodeMap.get(edge.target);
                    if (!src || !tgt) return null;
                    const isHighlighted =
                      selectedNode &&
                      (edge.source === selectedNode.id || edge.target === selectedNode.id);
                    const color = RISK_STYLE[edge.risk].color;
                    const marker =
                      edge.risk === 'High'
                        ? 'url(#arrowHigh)'
                        : edge.risk === 'Medium'
                          ? 'url(#arrowMed)'
                          : 'url(#arrowLow)';
                    return (
                      <g key={edge.id} opacity={isHighlighted || !selectedNode ? 0.95 : 0.25}>
                        <line
                          x1={src.x}
                          y1={src.y}
                          x2={tgt.x}
                          y2={tgt.y}
                          stroke={color}
                          strokeWidth={isHighlighted ? 3 : 2}
                          strokeDasharray={edge.relationship === 'shared_rake' ? '6 4' : undefined}
                          markerEnd={marker}
                        />
                      </g>
                    );
                  })}

                  {/* Nodes */}
                  {network.nodes.map((node) => {
                    const isSelected = selectedNode?.id === node.id;
                    const color = RISK_STYLE[node.risk].color;
                    const matchesFilter = riskFilter === 'All' || node.risk === riskFilter;
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onClick={() => setSelectedNode(node)}
                        className="cursor-pointer transition-opacity"
                        opacity={matchesFilter || isSelected ? 1 : 0.3}
                      >
                        {isSelected && (
                          <circle r="30" fill={color} fillOpacity="0.18" stroke={color} strokeWidth="1.5" />
                        )}
                        {node.type === 'station' ? (
                          <rect
                            x="-22"
                            y="-22"
                            width="44"
                            height="44"
                            rx="12"
                            fill="#091629"
                            stroke={color}
                            strokeWidth={isSelected ? 3 : 2}
                          />
                        ) : (
                          <circle
                            r="23"
                            fill="#102A4C"
                            stroke={color}
                            strokeWidth={isSelected ? 3 : 2}
                          />
                        )}
                        <text
                          textAnchor="middle"
                          dy="4"
                          fill="#FFFFFF"
                          fontSize="11"
                          fontWeight="700"
                          fontFamily="Space Grotesk, Inter, sans-serif"
                        >
                          {node.label}
                        </text>
                        <text
                          textAnchor="middle"
                          dy="39"
                          fill="#94A3B8"
                          fontSize="10"
                          fontFamily="Inter, sans-serif"
                        >
                          {node.sublabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3 py-2 text-[10px] text-slate-400">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm border border-[#00D4FF] bg-[#091629]" />
                      Station Node
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full border border-[#00D4FF] bg-[#102A4C]" />
                      Train Service
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-400" />
                      Shared Rake Proxy
                    </span>
                  </div>
                  <span className="text-amber-300">
                    {network.available ? 'Live Graph API' : 'Experimental Schema — No Live GNN'}
                  </span>
                </div>
              </div>
            </ChartCard>
          </div>

          {/* Selected Node Inspector */}
          <div className="xl:col-span-4">
            <div className="rail-card flex h-full flex-col justify-between space-y-4 p-5">
              {selectedNode ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${RISK_STYLE[selectedNode.risk].bg}`}
                        style={{ color: RISK_STYLE[selectedNode.risk].color }}
                      >
                        {selectedNode.type === 'train' ? (
                          <TrainFront className="h-5 w-5" />
                        ) : (
                          <Network className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {selectedNode.label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {selectedNode.sublabel}
                        </p>
                      </div>
                    </div>
                    <Badge variant={RISK_STYLE[selectedNode.risk].badge}>
                      {selectedNode.risk} Risk
                    </Badge>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {selectedNode.summary}
                  </p>

                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Connected Relationships ({selectedEdges.length})
                    </p>
                    {selectedEdges.map((edge) => {
                      const peerId = edge.source === selectedNode.id ? edge.target : edge.source;
                      const peer = nodeMap.get(peerId);
                      return (
                        <div
                          key={edge.id}
                          className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 text-xs dark:border-slate-800"
                        >
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-100">
                              {peer?.label || peerId} ({peer?.type || 'node'})
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {EDGE_LABEL[edge.relationship]} • {edge.label}
                            </p>
                          </div>
                          <Badge variant={RISK_STYLE[edge.risk].badge}>{edge.risk}</Badge>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={GitBranch}
                  title="Select a Graph Node"
                  description="Click any train or station node on the graph to inspect its conceptual links."
                />
              )}

              <div className="rounded-xl bg-amber-50 p-3 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{network.caveat}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <StatusBanner
          variant="warning"
          title="Propagation Risk Endpoint Not Connected"
          description={error}
          actionLabel="Inspect Illustrative Layout"
          onAction={handlePreview}
        />
      )}

      {/* Existing Incoming-Rake Risk Assessment Form + Result */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <PredictionForm
            onSubmit={handleSubmit}
            loading={loading}
            submitLabel="Assess Incoming-Rake Risk"
            showRakeEmphasis
          />
        </div>

        <div className="space-y-5 xl:col-span-5">
          {result ? (
            <div className="rail-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant={result.source === 'demo' ? 'demo' : 'experimental'} dot>
                  {result.source === 'demo'
                    ? 'ILLUSTRATIVE PLACEHOLDER'
                    : 'EXPERIMENTAL API RESPONSE'}
                </Badge>
                <Badge variant={RISK_STYLE[result.risk_level].badge}>
                  {result.risk_level} Risk
                </Badge>
              </div>

              <div className="my-5 flex justify-center">
                <CircularGauge
                  value={result.risk_score}
                  max={100}
                  label={`${result.risk_score}`}
                  sublabel="Risk Index"
                  color={RISK_STYLE[result.risk_level].color}
                />
              </div>

              <p className="text-center text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {result.downstream_impact_summary}
              </p>

              <div className="mt-4 space-y-2">
                {result.indicators.map((ind) => (
                  <div
                    key={ind.name}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 text-xs dark:border-slate-800"
                  >
                    <div>
                      <p className="font-medium text-slate-800 dark:text-slate-100">{ind.name}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {ind.value} • Weight: {ind.weight}
                      </p>
                    </div>
                    <Badge variant={RISK_STYLE[ind.status].badge}>{ind.status}</Badge>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{result.caveat}</span>
              </div>
            </div>
          ) : (
            <div className="rail-card p-6">
              <EmptyState
                icon={FlaskConical}
                title="Experimental Risk Assessment Ready"
                description="Submit the incoming-rake form to call POST /api/predict/propagation-risk or preview the illustrative risk gauge."
                action={
                  <button type="button" onClick={handlePreview} className="rail-btn-secondary">
                    <Eye className="h-4 w-4" />
                    Preview Risk Card
                  </button>
                }
              />
            </div>
          )}
        </div>
      </div>

      {/* Historical Incoming-Rake Analysis Chart */}
      {analytics && analytics.incoming_rake_analysis.length > 0 && (
        <ChartCard
          title="Incoming-Rake Delay Correlation (Historical Reference)"
          subtitle="Observed subsequent delay trends grouped by incoming-rake status (correlation ≠ causation)"
          action={
            <Badge variant={analytics.source === 'demo' ? 'demo' : 'success'}>
              {analytics.source === 'demo' ? 'Sample Data' : 'Live Analytics'}
            </Badge>
          }
        >
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.incoming_rake_analysis}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="avgSubsequentDelayMin"
                  name="Avg Delay (min)"
                  fill="#00B4D8"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="delayedPct"
                  name="Delayed Share (%)"
                  fill="#F59E0B"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      )}
    </div>
  );
};

export default PropagationRisk;
