import { forwardRef, useRef } from 'react';
import { gsap } from '../../animations/gsapConfig';
import { prepareStrokeDraw, useLogoAnimation } from '../animations/useLogoAnimation';
import { getLogoTokens } from './types';
import type { LogoControllerHandle, ModuleLogoProps } from './types';
import { cn } from '../../utils/format';

/**
 * Logo 3: Railway Delay Forecasting
 * Railway clock + moving minimal locomotive along track + forward prediction arrow + delay indicator.
 */
export const DelayForecastLogo = forwardRef<LogoControllerHandle, ModuleLogoProps>(
  (
    {
      size = 64,
      theme = 'dark',
      autoPlay = true,
      isStatic = false,
      interactive = true,
      className,
      title = 'Railway Delay Forecasting Logo',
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
        const clockArc = Array.from(svg.querySelectorAll('.df-clock'));
        const hands = svg.querySelectorAll('.df-hands');
        const rail = Array.from(svg.querySelectorAll('.df-rail'));
        const arrow = Array.from(svg.querySelectorAll('.df-arrow'));
        const train = svg.querySelectorAll('.df-train');
        const stages = svg.querySelectorAll('.df-stage');

        prepareStrokeDraw([...clockArc, ...rail, ...arrow]);
        gsap.set(hands, { rotation: -55, opacity: 0, transformOrigin: '40px 36px' });
        gsap.set(train, { x: -16, opacity: 0 });
        gsap.set(stages, { scale: 0, opacity: 0, transformOrigin: 'center center' });

        // 1. Clock outline draws and hands rotate smoothly
        tl.to(clockArc, { strokeDashoffset: 0, duration: 0.48, stagger: 0.08 })
          .to(hands, { opacity: 1, rotation: 0, duration: 0.48, ease: 'power3.out' }, '-=0.22')
          // 2. Track draws and minimal locomotive glides along it
          .to(rail, { strokeDashoffset: 0, duration: 0.36 }, '-=0.2')
          .to(train, { x: 0, opacity: 1, duration: 0.52, ease: 'power2.out' }, '-=0.18')
          // 3. Prediction arrow draws forward
          .to(arrow, { strokeDashoffset: 0, duration: 0.36 }, '-=0.18')
          // 4. Two-stage delay indicators illuminate
          .to(stages, { scale: 1, opacity: 1, duration: 0.25, stagger: 0.12, ease: 'back.out(1.7)' }, '-=0.12');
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
          {/* Minimal railway clock */}
          <circle
            className="df-clock"
            cx="40"
            cy="36"
            r="17"
            stroke={tokens.secondary}
            strokeWidth="2"
            strokeOpacity="0.45"
          />
          <path
            className="df-clock"
            d="M40 19 A17 17 0 1 1 25 44"
            stroke={tokens.accent}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <g className="df-hands">
            <path
              d="M40 36 V26 M40 36 L47 40"
              stroke={tokens.primary}
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <circle cx="40" cy="36" r="2.6" fill={tokens.accent} />

          {/* Minimal sleek locomotive silhouette gliding along track */}
          <g className="df-train">
            <path
              d="M28 65 H50 C54.5 65 58 62 59.5 59 L55 54 H30 C28.5 54 28 55 28 56.5 Z"
              fill={tokens.secondary}
              stroke={tokens.primary}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M47 56 H54 L56.5 59 H47 Z" fill={tokens.accent} />
            <circle cx="34" cy="66.5" r="2" fill={tokens.primary} />
            <circle cx="48" cy="66.5" r="2" fill={tokens.primary} />
          </g>

          {/* Railway track lines */}
          <path className="df-rail" d="M16 70 H67" stroke={tokens.primary} strokeWidth="2.2" strokeLinecap="round" />
          <path className="df-rail" d="M16 75 H60" stroke={tokens.muted} strokeWidth="1.5" strokeLinecap="round" />

          {/* Forward prediction arrow */}
          <path
            className="df-arrow"
            d="M65 54 L79 62 L65 70"
            stroke={tokens.accent}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Two-stage delay indicators */}
          <circle className="df-stage" cx="69" cy="24" r="3.4" fill="#22C55E" />
          <circle className="df-stage" cx="73" cy="35" r="3.4" fill="#FFB020" />
        </g>
      </svg>
    );
  }
);

DelayForecastLogo.displayName = 'DelayForecastLogo';
