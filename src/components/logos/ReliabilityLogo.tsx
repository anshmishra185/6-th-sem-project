import { forwardRef, useRef } from 'react';
import { gsap } from '../../animations/gsapConfig';
import { prepareStrokeDraw, useLogoAnimation } from '../animations/useLogoAnimation';
import { getLogoTokens } from './types';
import type { LogoControllerHandle, ModuleLogoProps } from './types';
import { cn } from '../../utils/format';

/**
 * Logo 5: Prediction Reliability Centre
 * Precision shield + target rings + conformal interval brackets + reliability check indicator.
 */
export const ReliabilityLogo = forwardRef<LogoControllerHandle, ModuleLogoProps>(
  (
    {
      size = 64,
      theme = 'dark',
      autoPlay = true,
      isStatic = false,
      interactive = true,
      className,
      title = 'Prediction Reliability Centre Logo',
      onStateChange,
    },
    ref
  ) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const tokens = getLogoTokens(theme);
    const green = '#22C55E';

    const { handleHoverEnter, handleFocus, handleClick } = useLogoAnimation({
      svgRef,
      autoPlay,
      isStatic,
      onStateChange,
      forwardedRef: ref,
      buildTimeline: (tl, svg) => {
        const shield = Array.from(svg.querySelectorAll('.rl-shield'));
        const rings = Array.from(svg.querySelectorAll('.rl-ring'));
        const check = Array.from(svg.querySelectorAll('.rl-check'));
        const axis = Array.from(svg.querySelectorAll('.rl-axis'));
        const leftBracket = svg.querySelectorAll('.rl-left');
        const rightBracket = svg.querySelectorAll('.rl-right');

        prepareStrokeDraw([...shield, ...rings, ...axis, ...check]);
        gsap.set(leftBracket, { x: -10, opacity: 0 });
        gsap.set(rightBracket, { x: 10, opacity: 0 });

        // 1. Shield outline draws
        tl.to(shield, { strokeDashoffset: 0, duration: 0.6, ease: 'power3.out' })
          // 2. Target rings appear
          .to(rings, { strokeDashoffset: 0, duration: 0.42, stagger: 0.1 }, '-=0.25')
          // 3. Confidence interval markers expand cleanly into position
          .to(axis, { strokeDashoffset: 0, duration: 0.25 }, '-=0.14')
          .to(leftBracket, { x: 0, opacity: 1, duration: 0.34, ease: 'power2.out' }, '-=0.16')
          .to(rightBracket, { x: 0, opacity: 1, duration: 0.34, ease: 'power2.out' }, '<')
          // 4. Reliability check indicator activates
          .to(check, { strokeDashoffset: 0, duration: 0.38, ease: 'power2.out' }, '-=0.12');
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
          <path
            className="rl-shield"
            d="M48 14 L74 24 V46 C74 63 62.5 75 48 82 C33.5 75 22 63 22 46 V24 Z"
            stroke={tokens.secondary}
            strokeWidth="2.5"
            strokeLinejoin="round"
            fill={tokens.surface}
          />
          {/* Target rings */}
          <circle className="rl-ring" cx="48" cy="46" r="15.5" stroke={tokens.accent} strokeWidth="2.1" />
          <circle className="rl-ring" cx="48" cy="46" r="9.5" stroke={green} strokeWidth="1.6" strokeOpacity="0.65" />
          {/* Lower and upper interval brackets */}
          <path className="rl-left" d="M30 40 L26 46 L30 52" stroke={green} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path className="rl-right" d="M66 40 L70 46 L66 52" stroke={green} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path className="rl-axis" d="M36 46 H60" stroke={tokens.muted} strokeWidth="1.5" strokeOpacity="0.55" strokeLinecap="round" />
          {/* Check indicator */}
          <path
            className="rl-check"
            d="M42.5 46.5 L46.5 50.5 L54.5 41.5"
            stroke={green}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    );
  }
);

ReliabilityLogo.displayName = 'ReliabilityLogo';
