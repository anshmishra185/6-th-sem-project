import React from 'react';
import { AlertCircle, GitFork, Users } from 'lucide-react';
import { RAILWAY_PHOTOS } from '../utils/media';
import { SpotlightCard } from '../components/landing/SpotlightCard';

const PROBLEMS = [
  {
    title: 'Unexpected Delays',
    description: 'Passengers often face uncertainty due to unexpected train delays.',
    icon: Users,
    accent: 'text-[#F59E0B] bg-[#F59E0B]/10',
    tag: 'Passenger Impact',
  },
  {
    title: 'Operational Challenges',
    description:
      'Railway authorities need better insights to understand and manage delay patterns.',
    icon: AlertCircle,
    accent: 'text-[#00D4FF] bg-[#00D4FF]/10',
    tag: 'Planning Visibility',
  },
  {
    title: 'Delay Impact',
    description:
      'A delay in railway operations can create additional scheduling and coordination challenges.',
    icon: GitFork,
    accent: 'text-[#EF4444] bg-[#EF4444]/10',
    tag: 'Coordination Risk',
  },
];

export const ProblemSection: React.FC = () => {
  return (
    <section className="relative overflow-hidden py-28 px-4 sm:px-6 lg:px-8">
      {/* Real Indian railway station backdrop */}
      <div className="absolute inset-0">
        <img
          src={RAILWAY_PHOTOS.csmtExterior.url}
          alt="Chhatrapati Shivaji Maharaj Terminus architecture"
          loading="lazy"
          className="parallax-img h-[115%] w-full object-cover object-center opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#050B18] via-[#050B18]/80 to-[#050B18]" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#00D4FF]">
            The Problem
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-white sm:text-5xl">
            Railway Delays Are More Than Just Waiting.
          </h2>
          <p className="mt-4 text-base text-slate-300">
            Millions of daily journeys across India depend on timely coordination across tracks,
            stations, and rakes. Understanding historical delay risk unlocks smarter planning.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
          {PROBLEMS.map((item) => {
            const Icon = item.icon;
            return (
              <SpotlightCard key={item.title} className="reveal-card p-7">
                <div className={`mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl ${item.accent}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  {item.tag}
                </p>
                <h3 className="mt-2 font-display text-xl font-bold text-white">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">{item.description}</p>
              </SpotlightCard>
            );
          })}
        </div>
      </div>
    </section>
  );
};
