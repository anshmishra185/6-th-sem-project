import React from 'react';
import { Brain, Database, LayoutDashboard, SlidersHorizontal, Sparkles } from 'lucide-react';
import { SpotlightCard } from '../components/landing/SpotlightCard';

const STEPS = [
  {
    num: '01',
    title: 'Historical Railway Data',
    desc: 'Collect historical railway journey records.',
    icon: Database,
  },
  {
    num: '02',
    title: 'Data Processing',
    desc: 'Clean, transform and prepare railway features.',
    icon: SlidersHorizontal,
  },
  {
    num: '03',
    title: 'Machine Learning',
    desc: 'Train predictive models using historical journey information.',
    icon: Brain,
  },
  {
    num: '04',
    title: 'Prediction Generation',
    desc: 'Generate delay classification and duration estimates.',
    icon: Sparkles,
  },
  {
    num: '05',
    title: 'Interactive Dashboard',
    desc: 'Display insights through a user-friendly web application.',
    icon: LayoutDashboard,
  },
];

export const HowItWorksSection: React.FC = () => {
  return (
    <section
      id="how-it-works"
      className="relative border-y border-white/10 bg-[#091629] py-28 px-4 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#00D4FF]">
            How It Works
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-5xl">
            From Railway Data to Intelligent Predictions.
          </h2>
          <p className="mt-4 text-base text-slate-400">
            A clean, reproducible ML pipeline bridging raw historical journey logs with an
            enterprise decision dashboard.
          </p>
        </div>

        <div className="relative mt-16">
          {/* Glowing railway track connector line on desktop */}
          <div
            className="pointer-events-none absolute left-8 right-8 top-12 hidden h-[2px] bg-gradient-to-r from-[#1677D2] via-[#00D4FF] to-[#22C55E] opacity-45 lg:block"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <SpotlightCard key={step.num} className="timeline-step p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#00D4FF]/35 bg-[#050B18] text-[#00D4FF] shadow-[0_0_20px_rgba(0,212,255,0.18)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-display text-sm font-bold tracking-widest text-[#00D4FF]/70">
                      STEP {step.num}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-base font-bold text-white">{step.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{step.desc}</p>
                </SpotlightCard>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
