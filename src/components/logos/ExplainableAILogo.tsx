import { forwardRef, useRef } from 'react';
import { gsap } from '../../animations/gsapConfig';
import { prepareStrokeDraw, useLogoAnimation } from '../animations/useLogoAnimation';
import { getLogoTokens } from './types';
import type { LogoControllerHandle, ModuleLogoProps } from './types';
import { cn } from '../../utils/format';

/**
 * Logo 1: Explainable AI Centre
 * Neural network + highlighted decision path + magnifying glass moving into focus.
 */
export const ExplainableAILogo = forwardRef<LogoControllerHandle, ModuleLogoProps>(
  (
    {
      size = 64,
      theme = 'dark',
      autoPlay = true,
      isStatic = false,
      interactive = true,
      className,
      title = 'Explainable AI Centre Logo',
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
        const nodes = svg.querySelectorAll('.xai-node');
        const lines = Array.from(svg.querySelectorAll('.xai-line'));
        const path = Array.from(svg.querySelectorAll('.xai-decision-path'));
        const lens = svg.querySelectorAll('.xai-lens');
        const glow = svg.querySelectorAll('.xai-glow');

        prepareStrokeDraw([...lines, ...path]);
        gsap.set(nodes, { scale: 0, opacity: 0, transformOrigin: 'center center' });
        gsap.set(glow, { scale: 0.5, opacity: 0, transformOrigin: '45px 45px' });
        gsap.set(lens, { x: 10, y: 10, opacity: 0, scale: 0.85, transformOrigin: '60px 60px' });

        // 1. Neural nodes appear sequentially
        tl.to(nodes, { scale: 1, opacity: 1, duration: 0.25, stagger: 0.06, ease: 'back.out(1.6)' })
          // 2. Connecting lines draw using stroke animation
          .to(lines, { strokeDashoffset: 0, duration: 0.42 }, '-=0.12')
          // 3. Highlighted prediction path glows
          .to(path, { strokeDashoffset: 0, duration: 0.55, ease: 'power2.inOut' }, '-=0.15')
          .to(glow, { scale: 1.25, opacity: 0.55, duration: 0.3 }, '-=0.25')
          // 4. Magnifying glass moves smoothly into position over the central decision node
          .to(lens, { x: 0, y: 0, opacity: 1, scale: 1, duration: 0.48, ease: 'power3.out' }, '-=0.2')
          .to(glow, { scale: 1, opacity: 0, duration: 0.32 });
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
          {/* Base neural network edges */}
          <path
            className="xai-line"
            d="M22 28 L45 45 L70 24 M20 62 L45 45 L72 60 M22 28 L20 62 M45 18 L45 45 M45 18 L70 24"
            stroke={tokens.secondary}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeOpacity="0.85"
          />
          {/* Highlighted prediction path */}
          <path
            className="xai-decision-path"
            d="M20 62 L45 45 L70 24"
            stroke={tokens.accent}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Neural nodes */}
          <circle className="xai-node" cx="22" cy="28" r="4.5" fill={tokens.surface} stroke={tokens.muted} strokeWidth="2" />
          <circle className="xai-node" cx="45" cy="18" r="4.5" fill={tokens.surface} stroke={tokens.muted} strokeWidth="2" />
          <circle className="xai-node" cx="70" cy="24" r="5.5" fill={tokens.surface} stroke={tokens.accent} strokeWidth="2.3" />
          <circle className="xai-node" cx="20" cy="62" r="5.5" fill={tokens.surface} stroke={tokens.accent} strokeWidth="2.3" />
          <circle className="xai-node" cx="72" cy="60" r="4.2" fill={tokens.surface} stroke={tokens.secondary} strokeWidth="1.9" />
          {/* Pulse halo & central core */}
          <circle className="xai-glow" cx="45" cy="45" r="15" stroke={tokens.accent} strokeWidth="1.6" />
          <circle className="xai-node" cx="45" cy="45" r="5.5" fill={tokens.accent} />
          {/* Magnifying glass explanation indicator */}
          <g className="xai-lens">
            <circle cx="45" cy="45" r="12.5" fill={tokens.accent} fillOpacity="0.1" stroke={tokens.primary} strokeWidth="2.2" />
            <path d="M54.5 54.5 L68 68" stroke={tokens.primary} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M58.5 58.5 L67 67" stroke={tokens.accent} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    );
  }
);

ExplainableAILogo.displayName = 'ExplainableAILogo';
