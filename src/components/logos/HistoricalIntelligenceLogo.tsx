import { forwardRef, useRef } from 'react';
import { gsap } from '../../animations/gsapConfig';
import { prepareStrokeDraw, useLogoAnimation } from '../animations/useLogoAnimation';
import { getLogoTokens } from './types';
import type { LogoControllerHandle, ModuleLogoProps } from './types';
import { cn } from '../../utils/format';

export const HistoricalIntelligenceLogo = forwardRef<LogoControllerHandle, ModuleLogoProps>(
  (
    {
      size = 64,
      theme = 'dark',
      autoPlay = true,
      isStatic = false,
      interactive = true,
      className,
      title = 'Historical Railway Intelligence Logo',
      onStateChange,
    },
    ref
  ) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const tokens = getLogoTokens(theme);

    const { handleHoverEnter, handleFocus, handleClick } = useLogoAnimation({
      svgRef,
      autoPlay,
      isStatic,
      onStateChange,
      forwardedRef: ref,
      buildTimeline: (tl, svg) => {
        const tracks = Array.from(svg.querySelectorAll('.hi-track'));
        const stems = Array.from(svg.querySelectorAll('.hi-stem'));
        const line = Array.from(svg.querySelectorAll('.hi-line'));
        const points = svg.querySelectorAll('.hi-dot');

        prepareStrokeDraw([...tracks, ...stems, ...line]);
        gsap.set(points, { scale: 0, opacity: 0, transformOrigin: 'center center' });

        // 1. Railway tracks draw
        tl.to(tracks, { strokeDashoffset: 0, duration: 0.45, stagger: 0.08 })
          // 2. Vertical timeline markers appear
          .to(stems, { strokeDashoffset: 0, duration: 0.3, stagger: 0.05 }, '-=0.1')
          // 3. Analytical line animates left to right
          .to(line, { strokeDashoffset: 0, duration: 0.72, ease: 'power2.inOut' }, '-=0.15')
          // 4. Data points illuminate sequentially
          .to(points, { scale: 1, opacity: 1, duration: 0.24, stagger: 0.08, ease: 'back.out(1.7)' }, '-=0.45');
      },
    });

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 96 96"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={title}
        tabIndex={interactive ? 0 : undefined}
        onMouseEnter={interactive ? handleHoverEnter : undefined}
        onFocus={interactive ? handleFocus : undefined}
        onClick={interactive ? handleClick : undefined}
        className={cn('railai-logo-svg', interactive && 'railai-logo-interactive', className)}
      >
        <g className="railai-logo-glow">
          <rect
            x="4"
            y="4"
            width="88"
            height="88"
            rx="22"
            fill={tokens.surface}
            stroke={tokens.secondary}
            strokeWidth="1.8"
          />
          <path className="hi-track" d="M18 70 H78" stroke={tokens.primary} strokeWidth="2.4" strokeLinecap="round" />
          <path className="hi-track" d="M18 76 H78" stroke={tokens.muted} strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.8" />
          <path className="hi-track" d="M26 70 V76 M39 70 V76 M52 70 V76 M65 70 V76" stroke={tokens.muted} strokeWidth="1.8" strokeLinecap="round" />
          <path className="hi-stem" d="M36 44 V67 M49 52 V67 M62 30 V67" stroke={tokens.secondary} strokeWidth="1.6" strokeDasharray="2.5 2.5" />
          <path
            className="hi-line"
            d="M22 58 L36 44 L49 52 L62 30 L75 36"
            stroke={tokens.accent}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle className="hi-dot" cx="22" cy="58" r="3.6" fill={tokens.surface} stroke={tokens.primary} strokeWidth="2" />
          <circle className="hi-dot" cx="36" cy="44" r="3.8" fill={tokens.surface} stroke={tokens.accent} strokeWidth="2" />
          <circle className="hi-dot" cx="49" cy="52" r="3.6" fill={tokens.surface} stroke={tokens.muted} strokeWidth="2" />
          <circle className="hi-dot" cx="62" cy="30" r="4.2" fill={tokens.accent} stroke={tokens.primary} strokeWidth="1.8" />
          <circle className="hi-dot" cx="75" cy="36" r="3.6" fill={tokens.surface} stroke={tokens.accent} strokeWidth="2" />
        </g>
      </svg>
    );
  }
);

HistoricalIntelligenceLogo.displayName = 'HistoricalIntelligenceLogo';
