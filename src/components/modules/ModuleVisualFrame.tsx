import React, { useEffect, useRef } from 'react';
import { ExternalLink } from 'lucide-react';
import { gsap } from '../../animations/gsapConfig';
import { runModuleVisualReveal } from '../animations/railwayImageAnimations';
import { cn } from '../../utils/format';

export interface ModuleVisualFrameProps {
  moduleNum: string;
  title: string;
  description: string;
  imageSrc: string;
  fallbackSrc?: string;
  imageAlt: string;
  sourceLabel: string;
  sourcePage: string;
  license: string;
  accentHex: string;
  logoSlot?: React.ReactNode;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
  footerMeta?: React.ReactNode;
  minHeightClass?: string;
  useScrollTrigger?: boolean;
  className?: string;
}

/**
 * Reusable GSAP-animated photographic identity header for each RailAI 2.0 module.
 * Uses authentic locally stored Indian Railways photography with clip-path reveal,
 * subtle hover zoom, animated accent line, and explicit source/license attribution.
 */
export const ModuleVisualFrame: React.FC<ModuleVisualFrameProps> = ({
  moduleNum,
  title,
  description,
  imageSrc,
  fallbackSrc,
  imageAlt,
  sourceLabel,
  sourcePage,
  license,
  accentHex,
  logoSlot,
  badges,
  actions,
  footerMeta,
  minHeightClass = 'min-h-[212px]',
  useScrollTrigger = false,
  className,
}) => {
  const rootRef = useRef<HTMLElement>(null);
  const [src, setSrc] = React.useState(imageSrc);

  useEffect(() => {
    setSrc(imageSrc);
  }, [imageSrc]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const ctx = gsap.context(() => {
      runModuleVisualReveal(root, { useScrollTrigger });
    }, root);
    return () => ctx.revert();
  }, [useScrollTrigger]);

  return (
    <section
      ref={rootRef}
      className={cn(
        'group relative overflow-hidden rounded-3xl border border-white/10 bg-[#050B18] shadow-card-hover',
        className
      )}
    >
      <div className={cn('mv-clip-frame relative w-full overflow-hidden', minHeightClass)}>
        {/* Authentic Railway Photograph */}
        <img
          src={src}
          alt={imageAlt}
          onError={() => {
            if (fallbackSrc && src !== fallbackSrc) setSrc(fallbackSrc);
          }}
          loading="eager"
          className="mv-photo absolute inset-0 h-full w-full scale-[1.01] object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.06]"
        />

        {/* Editorial readability gradient tinted subtly by module accent */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(105deg, rgba(5,11,24,0.95) 0%, rgba(7,27,53,0.84) 55%, ${accentHex}28 100%)`,
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050B18]/85 via-transparent to-[#050B18]/30" />

        {/* Subtle geometric accent rail line */}
        <div
          className="mv-accent-line absolute top-0 left-0 right-0 h-[3px]"
          style={{
            background: `linear-gradient(90deg, ${accentHex}, rgba(255,255,255,0.2), transparent)`,
          }}
        />

        {/* Corner technical grid overlay */}
        <div
          className="pointer-events-none absolute right-0 top-0 h-full w-1/2 opacity-15"
          style={{
            backgroundImage: `linear-gradient(${accentHex}55 1px, transparent 1px), linear-gradient(90deg, ${accentHex}55 1px, transparent 1px)`,
            backgroundSize: '32px 32px',
            maskImage: 'radial-gradient(ellipse at top right, black 10%, transparent 72%)',
          }}
        />

        {/* Foreground Content */}
        <div
          className={cn(
            'relative z-10 flex flex-col justify-between gap-4 p-6 sm:p-8',
            minHeightClass
          )}
        >
          <div className="mv-text-reveal flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em]"
                style={{
                  borderColor: `${accentHex}66`,
                  backgroundColor: 'rgba(5,11,24,0.72)',
                  color: accentHex,
                }}
              >
                Module {moduleNum}
              </span>
              {badges}
            </div>
            {actions && <div className="shrink-0">{actions}</div>}
          </div>

          <div className="mv-text-reveal flex items-center gap-4">
            {logoSlot && <div className="hidden shrink-0 sm:block">{logoSlot}</div>}
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold leading-tight text-white sm:text-3xl lg:text-[2rem]">
                {title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{description}</p>
              {footerMeta && <div className="mt-3">{footerMeta}</div>}
            </div>
          </div>

          {/* Authentic Photo Attribution & License Badge */}
          <div className="mv-text-reveal flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-slate-300/90">
            <span className="truncate rounded-lg bg-black/55 px-2.5 py-1 backdrop-blur-sm">
              Photo: {sourceLabel}
            </span>
            <a
              href={sourcePage}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-black/55 px-2.5 py-1 text-slate-200 backdrop-blur-sm transition hover:text-white"
              title="Open Wikimedia Commons source page"
            >
              <span>{license}</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
