import { forwardRef, useRef } from 'react';
import { gsap } from '../../animations/gsapConfig';
import { prepareStrokeDraw, useLogoAnimation } from '../animations/useLogoAnimation';
import { getLogoTokens } from './types';
import type { LogoControllerHandle, ModuleLogoProps } from './types';
import { cn } from '../../utils/format';

export const UnifiedPlatformLogo = forwardRef<LogoControllerHandle, ModuleLogoProps>(
  (
    {
      size = 64,
      theme = 'dark',
      autoPlay = true,
      isStatic = false,
      interactive = true,
      className,
      title = 'Unified Railway Intelligence Platform Logo',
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
        const core = svg.querySelectorAll('.up-core');
        const nodes = svg.querySelectorAll('.up-node');
        const spokes = Array.from(svg.querySelectorAll('.up-spoke'));
        const outer = svg.querySelectorAll('.up-outer');

        prepareStrokeDraw(spokes);
        gsap.set(core, { scale: 0, opacity: 0, transformOrigin: 'center center' });
        gsap.set(nodes, { scale: 0, opacity: 0, transformOrigin: 'center center' });
        gsap.set(outer, { rotation: -24, opacity: 0, transformOrigin: '48px 48px' });

        // 1. Central core appears
        tl.to(core, { scale: 1, opacity: 1, duration: 0.36, ease: 'back.out(1.6)' })
          // 2. Seven module nodes enter one by one
          .to(nodes, { scale: 1, opacity: 1, duration: 0.24, stagger: 0.06, ease: 'back.out(1.5)' }, '-=0.1')
          // 3. Radial connection lines draw
          .to(spokes, { strokeDashoffset: 0, duration: 0.45, stagger: 0.03 }, '-=0.2')
          // 4. Outer geometric structure settles with slight rotation
          .to(outer, { rotation: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }, '-=0.35');
      },
    });

    const nodeSpecs = [
      { cx: 48, cy: 19, stroke: tokens.accent },
      { cx: 70.7, cy: 29.9, stroke: theme === 'dark' ? '#A78BFA' : '#7C3AED' },
      { cx: 76.3, cy: 54.5, stroke: tokens.accent },
      { cx: 60.6, cy: 74.1, stroke: '#F59E0B' },
      { cx: 35.4, cy: 74.1, stroke: '#22C55E' },
      { cx: 19.7, cy: 54.5, stroke: tokens.muted },
      { cx: 25.3, cy: 29.9, stroke: tokens.secondary },
    ];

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
          <circle
            className="up-outer"
            cx="48"
            cy="48"
            r="29"
            stroke={tokens.secondary}
            strokeWidth="1.8"
            strokeDasharray="6 4"
          />
          <g>
            {nodeSpecs.map((n, i) => (
              <line
                key={i}
                className="up-spoke"
                x1={n.cx}
                y1={n.cy}
                x2="48"
                y2="48"
                stroke={tokens.muted}
                strokeWidth="1.6"
                strokeOpacity="0.72"
              />
            ))}
          </g>
          {nodeSpecs.map((n, i) => (
            <circle
              key={i}
              className="up-node"
              cx={n.cx}
              cy={n.cy}
              r="4.2"
              fill={tokens.surface}
              stroke={n.stroke}
              strokeWidth="2.1"
            />
          ))}
          <g className="up-core">
            <circle cx="48" cy="48" r="11" fill={tokens.surface} stroke={tokens.accent} strokeWidth="2.5" />
            <circle cx="48" cy="48" r="4.2" fill={tokens.accent} />
          </g>
        </g>
      </svg>
    );
  }
);

UnifiedPlatformLogo.displayName = 'UnifiedPlatformLogo';
