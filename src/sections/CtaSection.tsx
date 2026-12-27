import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Cpu } from 'lucide-react';
import { RAILWAY_PHOTOS } from '../utils/media';
import { MagneticButton } from '../components/landing/MagneticButton';

export const CtaSection: React.FC = () => {
  const navigate = useNavigate();

  return (
    <section
      id="cta"
      className="relative overflow-hidden py-32 px-4 sm:px-6 lg:px-8"
    >
      <div className="absolute inset-0">
        <img
          src={RAILWAY_PHOTOS.wag12Loco.url}
          alt="Indian Railways WAG-12 electric locomotive"
          loading="lazy"
          className="parallax-img h-[115%] w-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#050B18]/95 via-[#050B18]/80 to-[#091629]/85" />
      </div>

      <div className="relative z-10 mx-auto max-w-4xl text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-[#00D4FF]/35 bg-[#050B18]/75 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#00D4FF] backdrop-blur-md">
          <Cpu className="h-3.5 w-3.5" />
          Ready to Explore
        </p>
        <h2 className="mt-6 font-display text-4xl font-bold leading-tight text-white sm:text-5xl lg:text-6xl">
          The Future of Railway Intelligence{' '}
          <span className="bg-gradient-to-r from-[#00D4FF] to-[#1677D2] bg-clip-text text-transparent">
            Starts Here.
          </span>
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-base text-slate-300 sm:text-lg">
          Discover how AI-powered predictions can transform railway delay analysis and
          decision-making.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <MagneticButton
            onClick={() => navigate('/dashboard')}
            className="rounded-2xl bg-gradient-to-r from-[#1677D2] to-[#00D4FF] px-8 py-4 text-sm font-bold text-[#050B18] shadow-[0_0_40px_rgba(0,212,255,0.45)] transition hover:brightness-110"
          >
            Launch RailAI Platform
            <ArrowRight className="h-4 w-4" />
          </MagneticButton>
          <MagneticButton
            onClick={() => document.querySelector('#technology')?.scrollIntoView({ behavior: 'smooth' })}
            className="rounded-2xl border border-white/25 bg-white/5 px-7 py-4 text-sm font-semibold text-white backdrop-blur-md transition hover:border-[#00D4FF]/50 hover:bg-white/10"
          >
            Explore Technology
          </MagneticButton>
        </div>
      </div>
    </section>
  );
};
