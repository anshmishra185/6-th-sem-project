import React from 'react';
import { RAILWAY_PHOTOS } from '../utils/media';

const GALLERY = [
  RAILWAY_PHOTOS.vandeBharatHero,
  RAILWAY_PHOTOS.wap7Track,
  RAILWAY_PHOTOS.rajdhaniWap7,
  RAILWAY_PHOTOS.shatabdiExpress,
  RAILWAY_PHOTOS.csmtPlatform,
  RAILWAY_PHOTOS.chenabBridge,
  RAILWAY_PHOTOS.junctionOverbridge,
  RAILWAY_PHOTOS.howrahExterior,
  RAILWAY_PHOTOS.controlRoom,
];

export const RailwayGallerySection: React.FC = () => {
  return (
    <section className="gallery-section relative overflow-hidden bg-[#050B18] py-28">
      <div className="mx-auto mb-12 max-w-7xl px-4 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#00D4FF]">
          Authentic Indian Railways Gallery
        </p>
        <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-5xl">
          The Railway Network We Aim to Make Smarter.
        </h2>
        <p className="mt-3 max-w-2xl text-sm text-slate-400">
          Real Wikimedia Commons photographs across Vande Bharat, Rajdhani, Shatabdi, electric
          locomotives, junctions, bridges, platforms, and control rooms.
        </p>
      </div>

      {/* Horizontally scrolling track */}
      <div className="overflow-x-auto pb-4 [scrollbar-width:thin]">
        <div className="gallery-track flex w-max gap-5 px-4 sm:px-8">
          {GALLERY.map((photo) => (
            <a
              key={photo.id}
              href={photo.sourcePage}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative h-[280px] w-[320px] shrink-0 overflow-hidden rounded-3xl border border-white/10 bg-[#091629] sm:h-[320px] sm:w-[420px]"
            >
              <img
                src={photo.url}
                alt={photo.title}
                loading="lazy"
                className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050B18]/90 via-[#050B18]/15 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#00D4FF]">
                    {photo.category}
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-white">
                    {photo.title}
                  </p>
                </div>
                <span className="shrink-0 rounded-md bg-black/55 px-2 py-0.5 text-[10px] text-slate-200 backdrop-blur-sm">
                  {photo.license}
                </span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};
