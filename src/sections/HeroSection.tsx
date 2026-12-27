import React, { Suspense, lazy } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Sparkles } from 'lucide-react';
import { RAILWAY_PHOTOS } from '../utils/media';
import { MagneticButton } from '../components/landing/MagneticButton';
import { WebGLErrorBoundary } from '../components/landing/WebGLErrorBoundary';

const HeroRailScene = lazy(() => import('../components/landing/HeroRailScene'));

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();

  const scrollToInnovations = () => {
    document.querySelector('#features')?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollNext = () => {
    document.querySelector('#route-intel')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="home"
      className="relative flex min-h-screen w-full items-center overflow-hidden bg-[#050B18] pt-24 pb-16"
    >
      {/* Layer 1: Authentic Indian Railways Vande Bharat Express photo with clip-path reveal */}
      <div
        className="hero-bg-reveal absolute inset-0 overflow-hidden"
        style={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      >
        <img
          src={RAILWAY_PHOTOS.vandeBharatHero.url}
          alt="Indian Railways Vande Bharat Express"
          loading="eager"
          decoding="sync"
          className="hero-train-img h-full w-full scale-105 object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#050B18]/85 via-[#050B18]/65 to-[#050B18]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#050B18] via-[#050B18]/75 to-transparent" />
      </div>

      {/* Layer 2: Interactive React Three Fiber 3D Track Corridor, Light Trails & Particles */}
      <div className="pointer-events-auto absolute inset-0 z-10 hidden opacity-85 sm:block">
        <WebGLErrorBoundary>
          <Suspense fallback={null}>
            <HeroRailScene />
          </Suspense>
        </WebGLErrorBoundary>
      </div>

      {/* Subtle ambient grid vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-10 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(0,212,255,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(0,212,255,0.12) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse at center, black 25%, transparent 78%)',
        }}
        aria-hidden="true"
      />

      {/* Foreground Content */}
      <div className="relative z-20 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="hero-badge inline-flex items-center gap-2 rounded-full border border-[#00D4FF]/35 bg-[#091629]/80 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#00D4FF] backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              RailAI 2.0 • Explainable Railway Intelligence
            </div>

            <h1 className="mt-6 font-display text-4xl font-bold leading-[1.06] tracking-tight text-white sm:text-6xl lg:text-[4.15rem]">
              <span className="hero-word inline-block">Beyond</span>{' '}
              <span className="hero-word inline-block">Train</span>{' '}
              <span className="hero-word inline-block">Tracking.</span>
              <br />
              <span className="hero-word inline-block">Into</span>{' '}
              <span className="hero-word inline-block bg-gradient-to-r from-[#00D4FF] via-[#67E8F9] to-[#1677D2] bg-clip-text text-transparent">
                Railway Intelligence.
              </span>
            </h1>

            <p className="hero-subtitle mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Predict delays, understand model decisions and explore railway intelligence with
              AI-powered analytics. Predicting Delays. Explaining Intelligence. Powering Smarter
              Railways.
            </p>

            <div className="hero-ctas mt-8 flex flex-wrap items-center gap-4">
              <MagneticButton
                onClick={() => navigate('/dashboard')}
                className="rounded-2xl bg-gradient-to-r from-[#1677D2] to-[#00D4FF] px-7 py-3.5 text-sm font-bold text-[#050B18] shadow-[0_0_32px_rgba(0,212,255,0.4)] transition hover:brightness-110"
              >
                Explore RailAI 2.0
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
              <MagneticButton
                onClick={scrollToInnovations}
                className="rounded-2xl border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition hover:border-[#00D4FF]/50 hover:bg-white/10"
              >
                Discover Seven Innovations
              </MagneticButton>
            </div>

            <div className="hero-meta mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                SHAP Explainable AI
              </span>
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00D4FF]" />
                CatBoost • XGBoost • LightGBM
              </span>
              <span className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                Conformal Uncertainty &amp; Honest Modes
              </span>
            </div>
          </div>

          {/* Right layered depth showcase frame (real Vande Bharat photography with perspective) */}
          <div className="hero-card-layer hidden lg:col-span-5 lg:block">
            <div className="relative mx-auto max-w-md [perspective:1200px]">
              <div className="absolute -inset-6 rounded-3xl bg-gradient-to-tr from-[#00D4FF]/20 via-transparent to-[#1677D2]/25 blur-2xl" />
              <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-[#091629]/80 p-2.5 shadow-[0_30px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-transform duration-500 hover:[transform:rotateY(-4deg)_rotateX(3deg)]">
                <div className="relative h-64 overflow-hidden rounded-2xl">
                  <img
                    src={RAILWAY_PHOTOS.vandeBharatHero.url}
                    alt="Vande Bharat Express corridor"
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050B18]/90 via-transparent to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full border border-[#00D4FF]/40 bg-[#050B18]/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#00D4FF] backdrop-blur-md">
                    Authentic Corridor Photo
                  </span>
                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-slate-300">
                        Vande Bharat Express
                      </p>
                      <p className="font-display text-sm font-bold">
                        Mumbai Corridor • CC BY-SA 4.0
                      </p>
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2.5">
                    <p className="text-[10px] text-slate-400">Innovations</p>
                    <p className="mt-0.5 font-display font-semibold text-[#00D4FF]">7 Core AI</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2.5">
                    <p className="text-[10px] text-slate-400">Modules</p>
                    <p className="mt-0.5 font-display font-semibold text-white">14 Views</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-2.5">
                    <p className="text-[10px] text-slate-400">Integrity</p>
                    <p className="mt-0.5 font-display font-semibold text-[#22C55E]">3 Modes</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <button
        type="button"
        onClick={scrollNext}
        className="hero-scroll absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.26em] text-slate-400 transition hover:text-[#00D4FF]"
      >
        <span>Scroll to Explore</span>
        <ChevronDown className="h-4 w-4 animate-bounce text-[#00D4FF]" />
      </button>
    </section>
  );
};
