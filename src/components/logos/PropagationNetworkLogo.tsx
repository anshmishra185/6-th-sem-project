import { forwardRef, useRef } from 'react';
import { gsap } from '../../animations/gsapConfig';
import { prepareStrokeDraw, useLogoAnimation } from '../animations/useLogoAnimation';
import { getLogoTokens } from './types';
import type { LogoControllerHandle, ModuleLogoProps } from './types';
import { cn } from '../../utils/format';

/**
 * Logo 4: Railway Delay Propagation Network
 * Connected station nodes + railway signal mast + travelling amber delay pulse.
 */
export const PropagationNetworkLogo = forwardRef<LogoControllerHandle, ModuleLogoProps>(
  (
    {
      size = 64,
      theme = 'dark',
      autoPlay = true,
      isStatic = false,
      interactive = true,
      className,
      title = 'Delay Propagation Network Logo',
      onStateChange,
    },
    ref
  ) => {
    const svgRef = useRef<SVGSVGElement>(null);
    const tokens = getLogoTokens(theme);
    const amber = '#FFB020';

    const { handleHoverEnter, handleFocus, handleClick } = useLogoAnimation({
      svgRef,
      autoPlay,
      isStatic,
      onStateChange,
      forwardedRef: ref,
      buildTimeline: (tl, svg) => {
        const nodes = svg.querySelectorAll('.pn-node');
        const baseLinks = Array.from(svg.querySelectorAll('.pn-link'));
        const wave = Array.from(svg.querySelectorAll('.pn-wave'));
        const pulse = svg.querySelector('.pn-travel');
        const halo = svg.querySelectorAll('.pn-halo');
        const affectedHalo = svg.querySelectorAll('.pn-affected');
        const signal = svg.querySelectorAll('.pn-signal');

        prepareStrokeDraw([...baseLinks, ...wave]);
        gsap.set(nodes, { scale: 0, opacity: 0, transformOrigin: 'center center' });
        gsap.set(signal, { opacity: 0, y: -6 });
        gsap.set([halo, affectedHalo], { scale: 0.4, opacity: 0, transformOrigin: 'center center' });
        gsap.set(pulse, { opacity: 0 });

        // 1. Station nodes appear one after another
        tl.to(nodes, { scale: 1, opacity: 1, duration: 0.24, stagger: 0.07, ease: 'back.out(1.6)' })
          // 2. Railway connections draw
          .to(baseLinks, { strokeDashoffset: 0, duration: 0.42 }, '-=0.1')
          .to(signal, { opacity: 1, y: 0, duration: 0.28 }, '-=0.25')
          // 3. Amber delay pulse travels from origin -> hub -> downstream
          .to(halo, { scale: 1.2, opacity: 0.85, duration: 0.26 }, '-=0.05')
          .to(wave, { strokeDashoffset: 0, duration: 0.56, ease: 'power2.inOut' }, '-=0.1')
          .fromTo(
            pulse,
            { attr: { cx: 24, cy: 34 }, opacity: 1 },
            { attr: { cx: 48, cy: 48 }, duration: 0.28, ease: 'power1.inOut' },
            '<'
          )
          .to(pulse, { attr: { cx: 70, cy: 70 }, duration: 0.28, ease: 'power1.inOut' })
          .to(pulse, { opacity: 0, duration: 0.16 })
          // 4. Affected downstream node briefly illuminates
          .to(affectedHalo, { scale: 1.25, opacity: 0.8, duration: 0.26 }, '-=0.24')
          .to([halo, affectedHalo], { scale: 1, opacity: 0.45, duration: 0.3 });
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
          {/* Minimal railway signal mast */}
          <g className="pn-signal">
            <rect x="68" y="16" width="10" height="19" rx="5" fill={tokens.surface} stroke={tokens.muted} strokeWidth="1.6" />
            <circle cx="73" cy="22" r="2.2" fill={amber} />
            <circle cx="73" cy="29" r="2.2" fill="#22C55E" fillOpacity="0.45" />
          </g>
          {/* Base graph links */}
          <path
            className="pn-link"
            d="M24 34 L48 48 L67 30 M24 34 L30 70 M48 48 L70 70 M48 48 L30 70"
            stroke={tokens.secondary}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Active amber delay path */}
          <path
            className="pn-wave"
            d="M24 34 L48 48 L70 70"
            stroke={amber}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Travelling amber delay pulse */}
          <circle className="pn-travel" cx="24" cy="34" r="4.2" fill={amber} />
          {/* Halos */}
          <circle className="pn-halo" cx="24" cy="34" r="11.5" stroke={amber} strokeWidth="1.8" />
          <circle className="pn-affected" cx="70" cy="70" r="10.5" stroke={amber} strokeWidth="1.6" />
          {/* Station nodes */}
          <circle className="pn-node" cx="24" cy="34" r="6" fill={amber} stroke={tokens.surface} strokeWidth="2" />
          <circle className="pn-node" cx="48" cy="48" r="6.8" fill={tokens.surface} stroke={tokens.accent} strokeWidth="2.4" />
          <circle className="pn-node" cx="30" cy="70" r="5" fill={tokens.surface} stroke={tokens.secondary} strokeWidth="2" />
          <circle className="pn-node" cx="70" cy="70" r="5.6" fill={tokens.surface} stroke={amber} strokeWidth="2.2" />
        </g>
      </svg>
    );
  }
);

PropagationNetworkLogo.displayName = 'PropagationNetworkLogo';
