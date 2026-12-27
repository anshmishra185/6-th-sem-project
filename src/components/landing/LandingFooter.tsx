import React from 'react';
import { Link } from 'react-router-dom';
import { RailAiLogoIcon } from './FloatingNavbar';

export const LandingFooter: React.FC = () => {
  const scrollTo = (id: string) => {
    document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer
      id="about"
      className="border-t border-white/10 bg-[#040914] px-4 py-14 text-slate-400 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <RailAiLogoIcon className="h-9 w-9" />
              <div>
                <p className="font-display text-lg font-bold text-white">
                  Rail<span className="text-[#00D4FF]">AI</span>{' '}
                  <span className="text-xs font-semibold text-[#00D4FF]">2.0</span>
                </p>
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
                  Explainable Intelligence
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              An Explainable, Multi-Model and Uncertainty-Aware Railway Delay Prediction and
              Intelligence Platform — built with transparent Demo, Model, and Live modes.
            </p>
          </div>

          <div>
            <h4 className="mb-4 font-display text-xs font-semibold uppercase tracking-[0.16em] text-white">
              Navigation
            </h4>
            <ul className="space-y-2.5 text-sm">
              {[
                ['Home', '#home'],
                ['Features', '#features'],
                ['Technology', '#technology'],
                ['About', '#about'],
                ['Contact', '#cta'],
              ].map(([label, href]) => (
                <li key={label}>
                  <a
                    href={href}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo(href);
                    }}
                    className="transition hover:text-[#00D4FF]"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-4 font-display text-xs font-semibold uppercase tracking-[0.16em] text-white">
              Technology
            </h4>
            <ul className="space-y-2.5 text-sm">
              {['React & TypeScript', 'Python', 'Machine Learning', 'FastAPI', 'PostgreSQL'].map(
                (item) => (
                  <li key={item} className="text-slate-400">
                    {item}
                  </li>
                )
              )}
            </ul>
          </div>

          <div>
            <h4 className="mb-4 font-display text-xs font-semibold uppercase tracking-[0.16em] text-white">
              Platform &amp; Legal
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/dashboard" className="transition hover:text-[#00D4FF]">
                  Launch Dashboard
                </Link>
              </li>
              <li>
                <Link to="/brand-studio" className="transition hover:text-[#00D4FF]">
                  Brand Identity Studio
                </Link>
              </li>
              <li>
                <Link to="/settings?tab=support" className="transition hover:text-[#00D4FF]">
                  Photography Credits &amp; Info
                </Link>
              </li>
              <li>
                <span className="text-slate-500">GitHub Repository (configure link)</span>
              </li>
              <li>
                <Link to="/settings?tab=support" className="transition hover:text-[#00D4FF]">
                  Privacy Policy &amp; Terms
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} RailAI 2.0 — Explainable AI-Powered Railway Intelligence
            Platform.
          </p>
          <p>
            Predicting Delays. Explaining Intelligence. Powering Smarter Railways. Photos via
            Wikimedia Commons.
          </p>
        </div>
      </div>
    </footer>
  );
};
