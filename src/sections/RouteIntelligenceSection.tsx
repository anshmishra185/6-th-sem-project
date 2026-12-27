import React from 'react';
import { Activity, Clock, Cpu, Database, TrainFront } from 'lucide-react';
import { SpotlightCard } from '../components/landing/SpotlightCard';

const STATIONS = [
  { code: 'NDLS', name: 'New Delhi', status: 'Origin', dot: 'bg-[#22C55E]' },
  { code: 'CNB', name: 'Kanpur Central', status: 'Historical Node', dot: 'bg-[#00D4FF]' },
  { code: 'BPL', name: 'Bhopal Jn', status: 'Corridor Check', dot: 'bg-[#F59E0B]' },
  { code: 'MMCT', name: 'Mumbai Central', status: 'Destination', dot: 'bg-[#1677D2]' },
];

const STATS = [
  {
    label: 'Historical Journeys Analysed',
    value: 14530,
    suffix: '+',
    icon: Database,
    sub: 'Sample dataset index',
  },
  {
    label: 'Delay Predictions Generated',
    value: 428,
    suffix: '',
    icon: Activity,
    sub: 'Illustrative demo counter',
  },
  {
    label: 'Average Historical Delay',
    value: 34,
    suffix: ' min',
    icon: Clock,
    sub: 'Historical sample mean',
  },
  {
    label: 'Model Performance',
    value: null as number | null,
    suffix: '',
    icon: Cpu,
    sub: 'Loads from FastAPI backend',
  },
];

export const RouteIntelligenceSection: React.FC = () => {
  return (
    <section
      id="route-intel"
      className="relative border-y border-white/10 bg-[#091629] py-20 px-4 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00D4FF]">
              Corridor Intelligence Visual
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Route-Level Historical Delay Snapshot
            </h2>
          </div>
          <span className="w-fit rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3.5 py-1.5 text-[11px] font-semibold tracking-wider text-[#F59E0B]">
            INTERACTIVE DEMONSTRATION – HISTORICAL DATA / SAMPLE VALUES
          </span>
        </div>

        {/* Animated route corridor card */}
        <SpotlightCard className="p-6 sm:p-8" enableTilt={false}>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00D4FF]/15 text-[#00D4FF]">
                <TrainFront className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-white">
                  Illustrative Trunk Corridor • NDLS → MMCT
                </p>
                <p className="text-xs text-slate-400">
                  Static demonstration visual — not real-time GPS or NTES live tracking
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[#22C55E]/35 bg-[#22C55E]/10 px-3 py-1 text-xs font-medium text-[#22C55E]">
              Historical Sample Baseline
            </span>
          </div>

          <div className="relative my-8 px-2">
            {/* Base track line */}
            <div className="absolute left-4 right-4 top-4 h-1 rounded-full bg-white/10" />
            {/* Animated cyan corridor progress */}
            <div className="route-progress-line absolute left-4 top-4 h-1 w-[62%] rounded-full bg-gradient-to-r from-[#22C55E] via-[#00D4FF] to-[#1677D2] shadow-[0_0_16px_rgba(0,212,255,0.65)]" />

            <div className="relative grid grid-cols-2 gap-6 sm:grid-cols-4">
              {STATIONS.map((s) => (
                <div key={s.code} className="flex flex-col items-start sm:items-center sm:text-center">
                  <div
                    className={`h-8 w-8 rounded-full border-4 border-[#091629] ${s.dot} shadow-[0_0_16px_rgba(0,212,255,0.4)]`}
                  />
                  <p className="mt-3 font-display text-lg font-bold text-white">{s.code}</p>
                  <p className="text-xs font-medium text-slate-300">{s.name}</p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-500">
                    {s.status}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </SpotlightCard>

        {/* 4 GSAP Animated KPI Cards */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((stat) => {
            const Icon = stat.icon;
            return (
              <SpotlightCard key={stat.label} className="reveal-card p-6">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium text-slate-400">{stat.label}</p>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#00D4FF]/10 text-[#00D4FF]">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-3 font-display text-3xl font-bold tracking-tight text-white">
                  {stat.value !== null ? (
                    <span
                      className="gsap-counter"
                      data-target={stat.value}
                      data-suffix={stat.suffix}
                    >
                      0{stat.suffix}
                    </span>
                  ) : (
                    <span className="text-xl text-[#00D4FF]">Pending API</span>
                  )}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-500">{stat.sub}</p>
              </SpotlightCard>
            );
          })}
        </div>
      </div>
    </section>
  );
};
