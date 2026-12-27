import { forwardRef, useRef } from 'react';
import { gsap } from '../../animations/gsapConfig';
import { prepareStrokeDraw, useLogoAnimation } from '../animations/useLogoAnimation';
import { getLogoTokens } from './types';
import type { LogoControllerHandle, ModuleLogoProps } from './types';
import { cn } from '../../utils/format';

/**
 * Logo 2: Multi-Model Intelligence Centre
 * Three distinct ML nodes (CatBoost hexagon, XGBoost diamond, LightGBM triangle)
 * with travelling data pulses and a winning-model highlight.
 */
export const MultiModelLogo = forwardRef<LogoControllerHandle, ModuleLogoProps>(
  (
    {
      size = 64,
      theme = 'dark',
      autoPlay = true,
      isStatic = false,
      interactive = true,
      className,
      title = 'Multi-Model Intelligence Logo',
      onStateChange,
    },
    ref
  ) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const tokens = getLogoTokens(theme);
    const violet = theme === 'dark' ? '#A78BFA' : '#7C3AED';

    const { handleHoverEnter, handleFocus, handleClick } = useLogoAnimation({
      svgRef,
      autoPlay,
      isStatic,
      onStateChange,
      forwardedRef: ref,
      buildTimeline: (tl, svg) => {
        const modelNodes = svg.querySelectorAll('.mm-node');
        const lines = Array.from(svg.querySelectorAll('.mm-line'));
        const centerPrism = svg.querySelectorAll('.mm-center');
        const selectorRing = svg.querySelectorAll('.mm-ring');
        const p1 = svg.querySelector('.mm-pulse-1');
        const p2 = svg.querySelector('.mm-pulse-2');
        const p3 = svg.querySelector('.mm-pulse-3');

        prepareStrokeDraw(lines);
        gsap.set(modelNodes, { scale: 0, opacity: 0, transformOrigin: 'center center' });
        gsap.set(centerPrism, { scale: 0, opacity: 0, transformOrigin: 'center center' });
        gsap.set(selectorRing, { scale: 0.65, opacity: 0, rotation: -30, transformOrigin: '48px 24px' });
        gsap.set([p1, p2, p3], { opacity: 0, scale: 0.6, transformOrigin: 'center center' });

        // 1. Three model symbols appear individually
        tl.to(modelNodes, { scale: 1, opacity: 1, duration: 0.3, stagger: 0.11, ease: 'back.out(1.5)' })
          .to(lines, { strokeDashoffset: 0, duration: 0.38 }, '-=0.1')
          // 2. Data pulses travel towards the comparison centre
          .fromTo(p1, { attr: { cx: 48, cy: 24 }, opacity: 1, scale: 1 }, { attr: { cx: 48, cy: 51 }, opacity: 0, duration: 0.42 }, '-=0.05')
          .fromTo(p2, { attr: { cx: 26, cy: 65 }, opacity: 1, scale: 1 }, { attr: { cx: 48, cy: 51 }, opacity: 0, duration: 0.42 }, '-=0.28')
          .fromTo(p3, { attr: { cx: 70, cy: 65 }, opacity: 1, scale: 1 }, { attr: { cx: 48, cy: 51 }, opacity: 0, duration: 0.42 }, '-=0.28')
          // 3. Comparison indicator activates
          .to(centerPrism, { scale: 1, opacity: 1, duration: 0.3, ease: 'power3.out' }, '-=0.15')
          // 4. Selected model receives subtle highlight
          .to(selectorRing, { scale: 1, opacity: 1, rotation: 0, duration: 0.42, ease: 'power2.out' }, '-=0.1');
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
            className="mm-line"
            d="M48 24 L26 65 L70 65 Z"
            stroke={tokens.secondary}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            className="mm-line"
            d="M48 24 L48 51 M26 65 L48 51 M70 65 L48 51"
            stroke={tokens.muted}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Travelling data pulses */}
          <circle className="mm-pulse-1" cx="48" cy="24" r="3" fill={tokens.accent} />
          <circle className="mm-pulse-2" cx="26" cy="65" r="3" fill={tokens.secondary} />
          <circle className="mm-pulse-3" cx="70" cy="65" r="3" fill={violet} />
          {/* Selected-model indicator ring */}
          <circle
            className="mm-ring"
            cx="48"
            cy="24"
            r="14"
            stroke={tokens.accent}
            strokeWidth="1.8"
            strokeDasharray="4 3"
          />
          {/* CatBoost: Hexagon */}
          <path
            className="mm-node"
            d="M48 15 L56 19.5 V28.5 L48 33 L40 28.5 V19.5 Z"
            fill={tokens.surface}
            stroke={tokens.accent}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* XGBoost: Diamond */}
          <path
            className="mm-node"
            d="M26 55 L35 65 L26 75 L17 65 Z"
            fill={tokens.surface}
            stroke={tokens.secondary}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* LightGBM: Triangle */}
          <path
            className="mm-node"
            d="M70 56 L79 71 H61 Z"
            fill={tokens.surface}
            stroke={violet}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Central comparison prism */}
          <g className="mm-center">
            <circle cx="48" cy="51" r="7.5" fill={tokens.surface} stroke={tokens.primary} strokeWidth="2" />
            <path d="M44.5 51 H51.5 M48 47.5 V54.5" stroke={tokens.accent} strokeWidth="2" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    );
  }
);

MultiModelLogo.displayName = 'MultiModelLogo';
