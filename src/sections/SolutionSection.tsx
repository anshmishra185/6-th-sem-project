import React from 'react';
import { RAILWAY_PHOTOS } from '../utils/media';

const CAPABILITIES = [
  {
    num: '01',
    title: 'Explainable AI (SHAP)',
    desc: 'Break down why each prediction shifted from the baseline using SHAP TreeExplainer.',
  },
  {
    num: '02',
    title: 'Multi-Model Intelligence',
    desc: 'Evaluate and compare CatBoost, XGBoost, and LightGBM on chronological validation splits.',
  },
  {
    num: '03',
    title: 'Two-Stage Delay Forecasting',
    desc: 'Classify On-Time vs Delayed, then estimate delay minutes and hours/minutes.',
  },
  {
    num: '04',
    title: 'Propagation Network & Reliability',
    desc: 'Visualize conceptual graph links and quantify uncertainty with conformal intervals.',
  },
];

export const SolutionSection: React.FC = () => {
  return (
    <section className="relative bg-[#091629] py-28 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 lg:grid-cols-12">
        {/* Left: Real Indian Railways electric locomotive photo */}
        <div className="lg:col-span-6">
          <div className="clip-reveal relative overflow-hidden rounded-3xl border border-white/15 bg-[#050B18] shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
            <img
              src={RAILWAY_PHOTOS.wap7Track.url}
              alt="Indian Railways WAP-7 electric locomotive hauling express train"
              loading="lazy"
              className="h-[380px] w-full object-cover object-center sm:h-[460px]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050B18]/85 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#00D4FF]">
                  Authentic Fleet Photography
                </p>
                <p className="mt-0.5 font-display text-base font-bold text-white">
                  WAP-7 Electric Locomotive • Mainline Corridor
                </p>
              </div>
              <span className="rounded-lg bg-black/60 px-2 py-1 text-[10px] text-slate-200 backdrop-blur-sm">
                CC BY-SA 3.0
              </span>
            </div>
          </div>
        </div>

        {/* Right: AI Solution capabilities */}
        <div className="lg:col-span-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#00D4FF]">
            The AI Solution
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-white sm:text-5xl">
            Introducing Intelligence Into Railway Operations.
          </h2>
          <p className="mt-4 text-base text-slate-300">
            RailAI turns historical railway journey records into structured, interpretable machine
            learning predictions—delivered through a transparent FastAPI and React platform.
          </p>

          <div className="mt-10 divide-y divide-white/10">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.num}
                className="reveal-card group flex items-start gap-5 py-5 transition"
              >
                <span className="font-display text-2xl font-bold text-[#00D4FF]/80 transition group-hover:text-[#00D4FF]">
                  {cap.num}
                </span>
                <div>
                  <h3 className="font-display text-lg font-bold text-white transition group-hover:text-[#00D4FF]">
                    {cap.title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">{cap.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
