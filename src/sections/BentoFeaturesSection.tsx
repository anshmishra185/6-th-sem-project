import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { RAILWAY_PHOTOS } from '../utils/media';
import { SpotlightCard } from '../components/landing/SpotlightCard';

interface InnovationItem {
  num: string;
  title: string;
  desc: string;
  to: string;
  span: string;
  photo: string;
  photoAlt: string;
  tag: string;
  metricLabel: string;
  metricValue: string;
  accent?: string;
}

const SEVEN_INNOVATIONS: InnovationItem[] = [
  {
    num: '01',
    title: 'Explainable AI Centre (SHAP)',
    desc: 'Inspect global feature importance, SHAP waterfall charts, and individual prediction explanations without confusing correlation with physical causation.',
    to: '/explainability',
    span: 'lg:col-span-7',
    photo: RAILWAY_PHOTOS.signalCabin.url,
    photoAlt: 'Indian Railways signalling cabin',
    tag: 'SHAP TreeExplainer • XAI',
    metricLabel: 'Endpoint',
    metricValue: '/api/explainability/*',
    accent: 'text-[#00D4FF]',
  },
  {
    num: '02',
    title: 'Multi-Model Intelligence',
    desc: 'Compare CatBoost, XGBoost, and LightGBM across classification & regression using chronological validation, ROC curves, and model versioning.',
    to: '/models',
    span: 'lg:col-span-5',
    photo: RAILWAY_PHOTOS.controlRoom.url,
    photoAlt: 'Indian Railways control room',
    tag: 'CatBoost • XGBoost • LightGBM',
    metricLabel: 'Selection',
    metricValue: 'Validation-Driven',
    accent: 'text-[#00D4FF]',
  },
  {
    num: '03',
    title: 'Two-Stage Delay Forecasting',
    desc: 'Stage 1 classifies On-Time vs Delayed with probability; Stage 2 estimates expected delay minutes and hours/minutes.',
    to: '/predict',
    span: 'lg:col-span-5',
    photo: RAILWAY_PHOTOS.vandeBharatHero.url,
    photoAlt: 'Vande Bharat Express',
    tag: 'Classification + Regression',
    metricLabel: 'Workflow',
    metricValue: 'POST /predict/complete',
    accent: 'text-[#22C55E]',
  },
  {
    num: '04',
    title: 'Delay Propagation Network',
    desc: 'Interactive railway graph exploring train-to-station dependencies, shared-rake proxies, and downstream risk categories with scientific caveats.',
    to: '/propagation-risk',
    span: 'lg:col-span-7',
    photo: RAILWAY_PHOTOS.junctionOverbridge.url,
    photoAlt: 'Indian Railways junction overbridge',
    tag: 'Experimental • NetworkX / GNN',
    metricLabel: 'Graph Tiers',
    metricValue: 'Low / Medium / High',
    accent: 'text-[#F59E0B]',
  },
  {
    num: '05',
    title: 'Prediction Reliability Centre',
    desc: 'Quantify uncertainty via split conformal prediction intervals, reliability diagrams, Brier scores, and empirical coverage tracking.',
    to: '/reliability',
    span: 'lg:col-span-4',
    photo: RAILWAY_PHOTOS.rajdhaniWap7.url,
    photoAlt: 'Rajdhani Express hauled by WAP-7',
    tag: 'Conformal Prediction',
    metricLabel: 'Interval Target',
    metricValue: '90% Coverage Schema',
    accent: 'text-[#00D4FF]',
  },
  {
    num: '06',
    title: 'Historical Railway Intelligence',
    desc: 'Discover monthly trends, zone comparisons, departure-window heatmaps, and data-derived pattern insights with interactive filters.',
    to: '/analytics',
    span: 'lg:col-span-4',
    photo: RAILWAY_PHOTOS.konkanLandscape.url,
    photoAlt: 'Konkan Railway scenic route',
    tag: 'Analytics Suite',
    metricLabel: 'Visuals',
    metricValue: 'Area • Bar • Donut • Heat',
    accent: 'text-[#00D4FF]',
  },
  {
    num: '07',
    title: 'Unified Full-Stack Platform',
    desc: 'All 14 modules unified with FastAPI, PostgreSQL history, model monitoring, reports, and explicit Demo / Model / Live transparency modes.',
    to: '/dashboard',
    span: 'lg:col-span-4',
    photo: RAILWAY_PHOTOS.csmtExterior.url,
    photoAlt: 'Chhatrapati Shivaji Maharaj Terminus',
    tag: 'FastAPI + PostgreSQL',
    metricLabel: 'Integrity',
    metricValue: '14 Integrated Modules',
    accent: 'text-[#22C55E]',
  },
];

export const BentoFeaturesSection: React.FC = () => {
  return (
    <section
      id="features"
      className="relative bg-[#050B18] py-28 px-4 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#00D4FF]">
              Seven Core Differentiating Capabilities
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-5xl">
              Seven Innovations. One Explainable Platform.
            </h2>
            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Every capability powers a dedicated interactive module inside RailAI 2.0—built for
              technical credibility, transparency, and academic rigor.
            </p>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#00D4FF] transition hover:text-white"
          >
            Open Command Dashboard
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
          {SEVEN_INNOVATIONS.map((item) => (
            <Link key={item.num} to={item.to} className={`${item.span} block`}>
              <SpotlightCard className="reveal-card h-full min-h-[258px] p-0">
                <div className="relative flex h-full min-h-[258px] flex-col justify-between overflow-hidden">
                  <img
                    src={item.photo}
                    alt={item.photoAlt}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover object-center opacity-38 transition-transform duration-700 group-hover:scale-105 group-hover:opacity-50"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050B18] via-[#050B18]/78 to-[#050B18]/35" />

                  <div className="relative z-10 flex items-center justify-between p-6">
                    <div className="flex items-center gap-2.5">
                      <span className="font-display text-xs font-bold tracking-widest text-[#00D4FF]">
                        {item.num}
                      </span>
                      <span className="rounded-full border border-[#00D4FF]/35 bg-[#050B18]/75 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#00D4FF] backdrop-blur-md">
                        {item.tag}
                      </span>
                    </div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white backdrop-blur-md transition group-hover:border-[#00D4FF] group-hover:bg-[#00D4FF] group-hover:text-[#050B18]">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>

                  <div className="relative z-10 p-6 pt-0">
                    <h3 className="font-display text-xl font-bold text-white sm:text-2xl">
                      {item.title}
                    </h3>
                    <p className="mt-2 max-w-xl text-sm text-slate-300">{item.desc}</p>
                    <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#050B18]/75 px-3 py-1.5 text-[11px] backdrop-blur-sm">
                      <span className="text-slate-400">{item.metricLabel}:</span>
                      <span className={`font-mono font-semibold ${item.accent || 'text-[#00D4FF]'}`}>
                        {item.metricValue}
                      </span>
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};
