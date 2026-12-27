import React from 'react';
import {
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
import { SAMPLE_ANALYTICS } from '../services/sampleData';
import { SpotlightCard } from '../components/landing/SpotlightCard';

const SPLIT_DATA = [
  { name: 'On Time', value: SAMPLE_ANALYTICS.summary.predicted_on_time_journeys, color: '#22C55E' },
  { name: 'Delayed', value: SAMPLE_ANALYTICS.summary.predicted_delayed_journeys, color: '#EF4444' },
];

export const AnalyticsShowcase: React.FC = () => {
  return (
    <section
      id="analytics"
      className="relative border-y border-white/10 bg-[#091629] py-28 px-4 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#00D4FF]">
              Interactive Analytics
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-5xl">
              Data That Drives Better Decisions.
            </h2>
          </div>
          <span className="w-fit rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3.5 py-1.5 text-[11px] font-semibold text-[#F59E0B]">
            Sample Historical Data • Backend Pending
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SpotlightCard className="reveal-card p-6 lg:col-span-8" enableTilt={false}>
            <h3 className="font-display text-base font-bold text-white">
              Historical Monthly Delay Trend
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Illustrative average delay minutes vs on-time percentage across 12 months
            </p>
            <div className="mt-5 h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={SAMPLE_ANALYTICS.monthly_trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" strokeOpacity={0.5} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94A3B8' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#94A3B8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#050B18',
                      border: '1px solid rgba(0,212,255,0.35)',
                      borderRadius: 12,
                      color: '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="avgDelayMin"
                    name="Avg Delay (min)"
                    stroke="#00D4FF"
                    strokeWidth={3}
                    dot={{ r: 3.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="onTimePct"
                    name="On-Time (%)"
                    stroke="#22C55E"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </SpotlightCard>

          <SpotlightCard className="reveal-card p-6 lg:col-span-4" enableTilt={false}>
            <h3 className="font-display text-base font-bold text-white">
              On-Time vs Delayed Split
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">Sample historical journey distribution</p>
            <div className="mt-4 h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={SPLIT_DATA}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={4}
                  >
                    {SPLIT_DATA.map((e) => (
                      <Cell key={e.name} fill={e.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#050B18',
                      border: '1px solid rgba(0,212,255,0.35)',
                      borderRadius: 12,
                      color: '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </SpotlightCard>

          <SpotlightCard className="reveal-card p-6 lg:col-span-7" enableTilt={false}>
            <h3 className="font-display text-base font-bold text-white">
              Feature Importance (Illustrative)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Expected primary drivers — replaced by trained model weights when FastAPI connects
            </p>
            <div className="mt-4 h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={SAMPLE_ANALYTICS.feature_importance}
                  layout="vertical"
                  margin={{ left: 8, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" strokeOpacity={0.5} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={140}
                    tick={{ fontSize: 10, fill: '#CBD5E1' }}
                  />
                  <Tooltip
                    formatter={(v: number) => `${(v * 100).toFixed(1)}%`}
                    contentStyle={{
                      backgroundColor: '#050B18',
                      border: '1px solid rgba(0,212,255,0.35)',
                      borderRadius: 12,
                      color: '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="importance" name="Relative Weight" fill="#1677D2" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SpotlightCard>

          <SpotlightCard className="reveal-card flex flex-col justify-between p-6 lg:col-span-5" enableTilt={false}>
            <div>
              <h3 className="font-display text-base font-bold text-white">
                Model Performance Snapshot
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Scores are intentionally blank until verified evaluation metrics arrive from FastAPI
              </p>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                ['ROC-AUC', 'Pending API'],
                ['F1-Score', 'Pending API'],
                ['MAE (min)', 'Pending API'],
                ['RMSE (min)', 'Pending API'],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/10 bg-[#050B18]/70 p-4"
                >
                  <p className="text-[11px] text-slate-400">{label}</p>
                  <p className="mt-1 font-display text-base font-bold text-[#00D4FF]">{val}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-slate-500">
              No fabricated accuracy or R² numbers are shown on the landing page.
            </p>
          </SpotlightCard>
        </div>
      </div>
    </section>
  );
};
