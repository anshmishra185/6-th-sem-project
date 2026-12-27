import { forwardRef, useId, useRef } from 'react';
import { gsap } from '../../animations/gsapConfig';
import { prepareStrokeDraw, useLogoAnimation } from '../animations/useLogoAnimation';
import { getLogoTokens } from './types';
import type { LogoControllerHandle, LogoPlaybackState, LogoTheme, MainLogoVariant } from './types';
import { cn } from '../../utils/format';

export interface RailAILogoProps {
  variant?: MainLogoVariant;
  theme?: LogoTheme;
  size?: number;
  autoPlay?: boolean;
  isStatic?: boolean;
  interactive?: boolean;
  showVersion?: boolean;
  className?: string;
  onStateChange?: (state: LogoPlaybackState) => void;
}

export const RailAILogo = forwardRef<LogoControllerHandle, RailAILogoProps>(
  (
    {
      variant = 'horizontal',
      theme = 'dark',
      size = 44,
      autoPlay = false,
      isStatic = false,
      interactive = true,
      showVersion = true,
      className,
      onStateChange,
    },
    ref
  ) => {
    const uid = useId().replace(/:/g, '');
    const svgRef = useRef<SVGSVGElement>(null);
    const tokens = getLogoTokens(theme);

    const isMono = variant === 'monochrome';
    const isIconOnly = variant === 'icon' || variant === 'monochrome';
    const isCompact = variant === 'compact';

    const primaryStroke = isMono ? tokens.primary : theme === 'dark' ? '#FFFFFF' : '#071B35';
    const accentColor = isMono ? tokens.primary : tokens.accent;
    const secondaryStroke = isMono ? tokens.muted : tokens.secondary;
    const silverStroke = isMono ? tokens.muted : theme === 'dark' ? '#B8C5D6' : '#475569';
    const badgeFill =
      theme === 'dark' ? `url(#railFrame-${uid})` : isMono ? 'transparent' : '#F8FAFC';

    const { handleHoverEnter, handleFocus } = useLogoAnimation({
      svgRef,
      autoPlay,
      isStatic,
      onStateChange,
      forwardedRef: ref,
      buildTimeline: (tl, svg) => {
        const tracks = Array.from(svg.querySelectorAll('.ra-track'));
        const hull = Array.from(svg.querySelectorAll('.ra-hull'));
        const circuit = Array.from(svg.querySelectorAll('.ra-circuit'));
        const signalArc = Array.from(svg.querySelectorAll('.ra-arc'));
        const nodes = svg.querySelectorAll('.ra-node');
        const wordmark = svg.querySelectorAll('.ra-wordmark');

        prepareStrokeDraw([...tracks, ...hull, ...circuit, ...signalArc]);
        gsap.set(nodes, { scale: 0, transformOrigin: 'center center' });
        gsap.set(svg.querySelectorAll('.ra-visor'), { opacity: 0, scaleX: 0.7, transformOrigin: 'center center' });
        if (wordmark.length) gsap.set(wordmark, { opacity: 0, x: -10 });

        tl.to(tracks, { strokeDashoffset: 0, duration: 0.45, stagger: 0.08 })
          .to(hull, { strokeDashoffset: 0, duration: 0.65, ease: 'power3.out' }, '-=0.2')
          .to(svg.querySelectorAll('.ra-visor'), { opacity: 1, scaleX: 1, duration: 0.35 }, '-=0.25')
          .to(circuit, { strokeDashoffset: 0, duration: 0.45 }, '-=0.2')
          .to(nodes, { scale: 1, duration: 0.3, stagger: 0.06, ease: 'back.out(1.6)' }, '-=0.18')
          .to(signalArc, { strokeDashoffset: 0, duration: 0.45 }, '-=0.2');

        if (wordmark.length) {
          tl.to(wordmark, { opacity: 1, x: 0, duration: 0.45, stagger: 0.08 }, '-=0.35');
        }
      },
    });

    const viewBox = isIconOnly ? '0 0 96 96' : isCompact ? '0 0 218 96' : '0 0 370 96';
    const aspectWidth = isIconOnly ? size : isCompact ? Math.round(size * 2.27) : Math.round(size * 3.85);

    return (
      <svg
        ref={svgRef}
        viewBox={viewBox}
        width={aspectWidth}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="RailAI 2.0 Brand Logo"
        tabIndex={interactive ? 0 : undefined}
        onMouseEnter={interactive ? handleHoverEnter : undefined}
        onFocus={interactive ? handleFocus : undefined}
        className={cn(
          'railai-logo-svg',
          interactive && 'railai-logo-interactive',
          className
        )}
      >
        <defs>
          <linearGradient id={`railFrame-${uid}`} x1="8" y1="8" x2="88" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#071B35" />
            <stop offset="100%" stopColor="#102E57" />
          </linearGradient>
          <linearGradient id={`railVisor-${uid}`} x1="34" y1="32" x2="62" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={isMono ? tokens.primary : '#00D4FF'} />
            <stop offset="100%" stopColor={isMono ? tokens.muted : '#145DA0'} />
          </linearGradient>
        </defs>

        {/* Emblem Container */}
        <g className="railai-logo-glow">
          <rect
            x="8"
            y="8"
            width="80"
            height="80"
            rx="20"
            fill={badgeFill}
            stroke={secondaryStroke}
            strokeWidth="1.9"
          />

          {/* Outer predictive signal arc */}
          <path
            className="ra-arc"
            d="M24 33 A26 26 0 0 1 72 33"
            stroke={accentColor}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeOpacity="0.78"
          />

          {/* Original aerodynamic locomotive nose silhouette */}
          <path
            className="ra-hull"
            d="M32 56 L36 30 C37.4 24.5 42.2 22 48 22 C53.8 22 58.6 24.5 60 30 L64 56 L58 60 H38 L32 56 Z"
            stroke={primaryStroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            className="ra-hull"
            d="M48 22 V30"
            stroke={silverStroke}
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Split windshield visor */}
          <path
            className="ra-visor"
            d="M37 37.5 L48 34 L59 37.5 L57 42.5 L48 40 L39 42.5 Z"
            fill={`url(#railVisor-${uid})`}
          />

          {/* AI circuit neural connection */}
          <path
            className="ra-circuit"
            d="M38 49 L43 49 L48 52.5 L53 49 L58 49"
            stroke={accentColor}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle className="ra-node" cx="38" cy="49" r="1.9" fill={silverStroke} />
          <circle className="ra-node" cx="58" cy="49" r="1.9" fill={silverStroke} />
          <circle className="ra-node" cx="48" cy="52.5" r="2.8" fill={accentColor} />

          {/* Converging parallel railway track rails + sleepers */}
          <path
            className="ra-track"
            d="M40 60 L27 75 M56 60 L69 75"
            stroke={primaryStroke}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            className="ra-track"
            d="M35.5 65.5 H60.5 M31 71 H65"
            stroke={silverStroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Side predictive beacons */}
          <circle className="ra-node" cx="20" cy="46" r="1.7" fill={accentColor} fillOpacity="0.82" />
          <circle className="ra-node" cx="76" cy="46" r="1.7" fill={accentColor} fillOpacity="0.82" />
        </g>

        {/* Wordmark (Horizontal & Compact) */}
        {!isIconOnly && (
          <g>
            <text
              className="ra-wordmark railai-wordmark-text"
              x="104"
              y={isCompact ? '59' : '53'}
              fontSize={isCompact ? '34' : '38'}
              fontWeight="700"
              fill={primaryStroke}
            >
              Rail<tspan fill={accentColor}>AI</tspan>
            </text>

            {showVersion && (
              <g className="ra-wordmark">
                <rect
                  x={isCompact ? '176' : '226'}
                  y={isCompact ? '36' : '29'}
                  width="38"
                  height="21"
                  rx="6"
                  fill={accentColor}
                  fillOpacity="0.14"
                  stroke={accentColor}
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                />
                <text
                  x={isCompact ? '195' : '245'}
                  y={isCompact ? '51' : '44'}
                  textAnchor="middle"
                  fontFamily="Space Grotesk, Inter, sans-serif"
                  fontSize="11.5"
                  fontWeight="700"
                  fill={accentColor}
                >
                  2.0
                </text>
              </g>
            )}

            {!isCompact && (
              <text
                className="ra-wordmark railai-tagline-text"
                x="105"
                y="72"
                fontSize="8.8"
                fontWeight="600"
                fill={silverStroke}
              >
                INTELLIGENT RAILWAY PREDICTION PLATFORM
              </text>
            )}
          </g>
        )}
      </svg>
    );
  }
);

RailAILogo.displayName = 'RailAILogo';
