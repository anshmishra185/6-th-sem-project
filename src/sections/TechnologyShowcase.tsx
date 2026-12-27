import React, { Suspense, lazy } from 'react';
import { WebGLErrorBoundary } from '../components/landing/WebGLErrorBoundary';

const AiCoreScene = lazy(() => import('../components/landing/AiCoreScene'));

const STACK_TAGS = [
  'Machine Learning',
  'Predictive Analytics',
  'CatBoost',
  'XGBoost',
  'LightGBM',
  'Python',
  'FastAPI',
  'React',
  'PostgreSQL',
];

export const TechnologyShowcase: React.FC = () => {
  return (
    <section
      id="technology"
      className="relative overflow-hidden bg-[#050B18] py-28 px-4 sm:px-6 lg:px-8"
    >
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00D4FF]/10 blur-[120px]"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#00D4FF]">
            3D Technology Core
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-5xl">
            Powered by Artificial Intelligence.
          </h2>
          <p className="mt-4 text-base text-slate-400">
            Move your cursor to orbit the RailAI neural intelligence core. Built to connect
            gradient-boosted ML pipelines with high-speed FastAPI inference and PostgreSQL storage.
          </p>
        </div>

        <div className="mt-12 h-[420px] w-full overflow-hidden rounded-3xl border border-white/10 bg-[#091629]/60 backdrop-blur-sm sm:h-[520px]">
          <WebGLErrorBoundary
            fallback={
              <div className="flex h-full w-full items-center justify-center p-8 text-center">
                <div className="max-w-md space-y-3">
                  <div className="mx-auto h-20 w-20 rounded-full border border-[#00D4FF]/40 bg-[#00D4FF]/15 shadow-[0_0_40px_rgba(0,212,255,0.35)]" />
                  <p className="font-display text-lg font-bold text-white">
                    RailAI Intelligence Core
                  </p>
                  <p className="text-xs text-slate-400">
                    3D WebGL view unavailable on this device. All core stack technologies are listed
                    below.
                  </p>
                </div>
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center text-sm text-[#00D4FF]">
                  Initializing 3D Neural Core...
                </div>
              }
            >
              <AiCoreScene />
            </Suspense>
          </WebGLErrorBoundary>
        </div>

        {/* Accessible responsive technology pill strip */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
          {STACK_TAGS.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium text-slate-200 transition hover:border-[#00D4FF]/50 hover:text-[#00D4FF]"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};
