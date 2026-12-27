import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Info,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  DelayForecastLogo,
  ExplainableAILogo,
  HistoricalIntelligenceLogo,
  MultiModelLogo,
  PropagationNetworkLogo,
  RailAILogo,
  ReliabilityLogo,
  UnifiedPlatformLogo,
} from '../components/logos';
import type {
  LogoControllerHandle,
  LogoPlaybackState,
  LogoTheme,
  MainLogoVariant,
  ModuleLogoProps,
} from '../components/logos/types';
import { LogoAnimationControls } from '../components/animations/LogoAnimationControls';
import { SpotlightCard } from '../components/landing/SpotlightCard';
import { MainProjectBrand } from '../components/branding/MainProjectBrand';
import { Badge } from '../components/common/Badge';
import { cn } from '../utils/format';

interface ModuleSpec {
  id: string;
  num: string;
  name: string;
  shortDesc: string;
  meaning: string;
  choreography: string[];
  colors: string[];
  route: string;
  svgFile: string;
  caveat?: string;
  Component: React.ForwardRefExoticComponent<
    ModuleLogoProps & React.RefAttributes<LogoControllerHandle>
  >;
}

const MODULE_SPECS: ModuleSpec[] = [
  {
    id: 'explainable-ai',
    num: '01',
    name: 'Explainable AI Centre',
    shortDesc: 'Central intelligence node with interconnected inputs and a highlighted explanation path.',
    meaning: 'Understanding why an AI model makes a prediction.',
    choreography: [
      'Surrounding input nodes enter one by one',
      'Secondary neural links draw progressively',
      'Central intelligence node illuminates with a subtle pulse',
      'Highlighted cyan explanation path travels from input to output',
      'Composition settles into a crisp analytical mark',
    ],
    colors: ['#00D4FF', '#145DA0', '#B8C5D6'],
    route: '/explainability',
    svgFile: 'explainable-ai.svg',
    Component: ExplainableAILogo,
  },
  {
    id: 'multi-model',
    num: '02',
    name: 'Multi-Model Intelligence',
    shortDesc: 'Three distinct algorithm nodes (hexagon, diamond, triangle) linked around a comparison prism.',
    meaning: 'Multiple ML algorithms working together for better prediction.',
    choreography: [
      'CatBoost, XGBoost, and LightGBM nodes appear sequentially',
      'Triad comparison links draw cleanly',
      'Each model node emits a staggered independent pulse',
      'Central comparison prism enters',
      'Dashed cyan selector ring locks onto the winning model node',
    ],
    colors: ['#145DA0', '#00D4FF', '#A78BFA'],
    route: '/models',
    svgFile: 'multi-model.svg',
    Component: MultiModelLogo,
  },
  {
    id: 'delay-forecast',
    num: '03',
    name: 'Two-Stage Delay Forecasting',
    shortDesc: 'Precision clock arc merged with a forward railway track and two-stage indicator dots.',
    meaning: 'Predicting whether a train will be delayed and estimating delay duration.',
    choreography: [
      'Clock arc and outer reference ring draw',
      'Hour and minute hands sweep smoothly into place',
      'Parallel railway track lines extend forward',
      'Forward prediction chevron slides along the rail',
      'Stage 1 (green) and Stage 2 (cyan) indicators illuminate',
    ],
    colors: ['#145DA0', '#00D4FF', '#22C55E'],
    route: '/predict',
    svgFile: 'delay-forecast.svg',
    Component: DelayForecastLogo,
  },
  {
    id: 'propagation-network',
    num: '04',
    name: 'Railway Delay Propagation',
    shortDesc: 'Connected station-service graph with an originating warning node and downstream highlight.',
    meaning: 'Understanding possible delay effects across connected railway services.',
    choreography: [
      'Station and service nodes populate the topology',
      'Base railway connection lines draw between nodes',
      'Originating node receives an amber warning halo',
      'Highlight travels down connected downstream edges',
      'Final topology settles cleanly for inspection',
    ],
    colors: ['#F59E0B', '#145DA0', '#00D4FF'],
    route: '/propagation-risk',
    svgFile: 'propagation-network.svg',
    caveat: 'Experimental module: does not imply verified causal propagation without linked event data.',
    Component: PropagationNetworkLogo,
  },
  {
    id: 'reliability',
    num: '05',
    name: 'Prediction Reliability Centre',
    shortDesc: 'Protective outer shield, circular confidence boundary, central estimate, and interval brackets.',
    meaning: 'Understanding prediction reliability and uncertainty.',
    choreography: [
      'Protective outer shield geometry draws symmetrically',
      'Circular confidence boundary forms inside',
      'Central point estimate dot pops into focus',
      'Lower and upper conformal bracket markers slide inward',
      'Symbol settles into a balanced precision mark',
    ],
    colors: ['#22C55E', '#00D4FF', '#071B35'],
    route: '/reliability',
    svgFile: 'reliability.svg',
    caveat: 'Communicates uncertainty ranges — never implies guaranteed 100% prediction accuracy.',
    Component: ReliabilityLogo,
  },
  {
    id: 'historical-intelligence',
    num: '06',
    name: 'Historical Railway Intelligence',
    shortDesc: 'Parallel railway tracks transforming into a time-series trend line with timeline sleepers.',
    meaning: 'Discovering railway delay patterns through historical data.',
    choreography: [
      'Railway track rails and sleeper ticks draw along baseline',
      'Subtle vertical timeline stems emerge',
      'Trend line animates smoothly from left to right',
      'Historical data nodes illuminate sequentially along the curve',
      'Final analytical icon locks into crisp static alignment',
    ],
    colors: ['#00D4FF', '#145DA0', '#FFFFFF'],
    route: '/analytics',
    svgFile: 'historical-intelligence.svg',
    Component: HistoricalIntelligenceLogo,
  },
  {
    id: 'unified-platform',
    num: '07',
    name: 'Unified Intelligence Platform',
    shortDesc: 'Seven interconnected module nodes orbiting one central RailAI intelligence core.',
    meaning: 'Seven intelligent capabilities working as one railway platform.',
    choreography: [
      'Central RailAI intelligence core emerges',
      'All seven capability nodes enter sequentially',
      'Radial connection spokes draw outward from core',
      'Outer dashed railway structure rotates into lock position',
      'Complete integrated platform emblem settles harmoniously',
    ],
    colors: ['#071B35', '#00D4FF', '#B8C5D6'],
    route: '/dashboard',
    svgFile: 'unified-platform.svg',
    Component: UnifiedPlatformLogo,
  },
];

const PALETTE = [
  { name: 'Deep Navy', hex: '#071B35', role: 'Primary emblem canvas & authority' },
  { name: 'Railway Blue', hex: '#145DA0', role: 'Structural strokes & rail geometry' },
  { name: 'Electric Cyan', hex: '#00D4FF', role: 'AI signals, active traces & paths' },
  { name: 'Pure White', hex: '#FFFFFF', role: 'Primary wordmark & track lines' },
  { name: 'Metallic Silver', hex: '#B8C5D6', role: 'Sleepers, metadata & secondary UI' },
];

const ModuleLogoCard: React.FC<{ spec: ModuleSpec; globalTheme: LogoTheme }> = ({
  spec,
  globalTheme,
}) => {
  const logoRef = useRef<LogoControllerHandle>(null);
  const [state, setState] = useState<LogoPlaybackState>('idle');
  const [localTheme, setLocalTheme] = useState<LogoTheme | null>(null);
  const [expanded, setExpanded] = useState(false);

  const effectiveTheme = localTheme ?? globalTheme;
  const LogoComponent = spec.Component;

  return (
    <SpotlightCard
      enableTilt={false}
      className="border-white/10 bg-[#091629]/85 p-5 sm:p-6"
    >
      <div className="flex h-full flex-col justify-between gap-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          {/* Independent Animated Stage */}
          <div
            className={cn(
              'relative flex h-32 w-32 shrink-0 items-center justify-center rounded-2xl border transition-colors',
              effectiveTheme === 'dark'
                ? 'border-white/10 bg-[#050B18]'
                : 'border-slate-200 bg-[#F1F5F9]'
            )}
          >
            <LogoComponent
              ref={logoRef}
              size={92}
              theme={effectiveTheme}
              autoPlay={false}
              onStateChange={setState}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-[#00D4FF]">{spec.num}</span>
                <Badge variant="info">{spec.svgFile}</Badge>
              </div>
              <button
                type="button"
                onClick={() =>
                  setLocalTheme((prev) =>
                    (prev ?? globalTheme) === 'dark' ? 'light' : 'dark'
                  )
                }
                className="rounded-lg border border-white/10 p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                title="Toggle card logo theme"
              >
                {effectiveTheme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <h3 className="font-display text-lg font-bold text-white">{spec.name}</h3>
            <p className="text-xs leading-relaxed text-slate-300">{spec.shortDesc}</p>

            <div className="flex items-center gap-1.5 pt-1">
              {spec.colors.map((c) => (
                <span
                  key={c}
                  className="h-3.5 w-3.5 rounded-full border border-white/25"
                  style={{ backgroundColor: c }}
                  title={c}
                />
              ))}
              <span className="ml-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                {state}
              </span>
            </div>
          </div>
        </div>

        {/* Independent Playback Controls & Links */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <LogoAnimationControls
            state={state}
            onPlay={() => logoRef.current?.play()}
            onPause={() => logoRef.current?.pause()}
            onReplay={() => logoRef.current?.replay()}
            onStatic={() => logoRef.current?.showStatic()}
          />

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setExpanded((p) => !p)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 transition hover:text-[#00D4FF]"
            >
              {expanded ? 'Hide Details' : 'Explanation'}
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            <Link
              to={spec.route}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00D4FF] transition hover:text-white"
            >
              Open
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {expanded && (
          <div className="space-y-3 rounded-xl border border-white/10 bg-[#050B18]/85 p-4 text-xs">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#00D4FF]">
                Logo Meaning
              </p>
              <p className="mt-0.5 text-slate-200">&ldquo;{spec.meaning}&rdquo;</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#00D4FF]">
                GSAP Choreography Sequence
              </p>
              <ol className="mt-1 list-decimal space-y-1 pl-4 text-slate-300">
                {spec.choreography.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            {spec.caveat && (
              <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300 border border-amber-400/20">
                {spec.caveat}
              </p>
            )}
          </div>
        )}
      </div>
    </SpotlightCard>
  );
};

export const BrandIdentityStudio: React.FC = () => {
  const mainLogoRef = useRef<LogoControllerHandle>(null);
  const [mainState, setMainState] = useState<LogoPlaybackState>('idle');
  const [mainVariant, setMainVariant] = useState<MainLogoVariant>('horizontal');
  const [mainTheme, setMainTheme] = useState<LogoTheme>('dark');
  const [globalModuleTheme, setGlobalModuleTheme] = useState<LogoTheme>('dark');
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const handleCopy = (hex: string) => {
    navigator.clipboard?.writeText(hex).catch(() => {});
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1500);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Independent RailAI 2.0 + Separate Official Indian Railways Logo Slot */}
      <MainProjectBrand theme="dark" />

      {/* Studio Hero Header */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#050B18] p-6 shadow-2xl sm:p-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(rgba(0,212,255,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(0,212,255,0.14) 1px, transparent 1px)',
            backgroundSize: '42px 42px',
            maskImage: 'radial-gradient(ellipse at top right, black 25%, transparent 75%)',
          }}
        />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00D4FF]/35 bg-[#091629] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#00D4FF]">
              <Sparkles className="h-3.5 w-3.5" />
              Brand Identity &amp; GSAP Motion System
            </div>
            <h2 className="mt-4 font-display text-3xl font-bold text-white sm:text-4xl">
              RailAI 2.0 Brand Identity Studio
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Original scalable SVG geometry and independent GSAP 3 timelines communicating Indian
              railway heritage, modern transportation engineering, and explainable artificial
              intelligence.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="info">SVG Master Assets</Badge>
            <Badge variant="success">GSAP 3 + Context Cleanup</Badge>
            <Badge variant="warning">Reduced-Motion Ready</Badge>
          </div>
        </div>

        {/* Main Logo Stage */}
        <div className="relative z-10 mt-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(['horizontal', 'compact', 'icon', 'monochrome'] as MainLogoVariant[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setMainVariant(v)}
                  className={cn(
                    'rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition',
                    mainVariant === v
                      ? 'bg-[#00D4FF] text-[#050B18]'
                      : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  )}
                >
                  {v}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMainTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
              >
                {mainTheme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {mainTheme === 'dark' ? 'Preview Light' : 'Preview Dark'}
              </button>
              <LogoAnimationControls
                state={mainState}
                onPlay={() => mainLogoRef.current?.play()}
                onPause={() => mainLogoRef.current?.pause()}
                onReplay={() => mainLogoRef.current?.replay()}
                onStatic={() => mainLogoRef.current?.showStatic()}
              />
            </div>
          </div>

          <div
            className={cn(
              'flex min-h-[210px] items-center justify-center overflow-x-auto rounded-2xl border p-8 transition-colors',
              mainTheme === 'dark'
                ? 'border-white/10 bg-[#071B35]'
                : 'border-slate-300 bg-[#F8FAFC]'
            )}
          >
            <RailAILogo
              ref={mainLogoRef}
              variant={mainVariant}
              theme={mainTheme}
              size={mainVariant === 'icon' || mainVariant === 'monochrome' ? 120 : 96}
              autoPlay
              onStateChange={setMainState}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>Hover or focus any logo to trigger its independent GSAP choreography.</span>
            <span className="font-mono text-[#00D4FF]">State: {mainState}</span>
          </div>
        </div>
      </section>

      {/* Favicon & Scale Strip */}
      <section className="rounded-3xl border border-white/10 bg-[#050B18] p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#00D4FF]">
              Scalability &amp; Favicon System
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-white">
              App Icon &amp; Multi-Resolution Preview
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Served directly from <code className="text-[#00D4FF]">public/favicon.svg</code> with crisp vector geometry down to 16px.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-5">
            {[16, 32, 48, 72].map((px) => (
              <div key={px} className="flex flex-col items-center gap-2">
                <div className="flex items-center justify-center rounded-xl border border-white/10 bg-[#091629] p-2.5">
                  <RailAILogo variant="icon" size={px} isStatic interactive={false} />
                </div>
                <span className="font-mono text-[10px] text-slate-400">{px}px</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Seven Unique Animated Module Logos */}
      <section className="space-y-5 rounded-3xl border border-white/10 bg-[#050B18] p-6 sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#00D4FF]">
              Seven Unique Animated Module Marks
            </p>
            <h3 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Independent Motion Identities
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Each module owns its own original SVG artwork and isolated GSAP timeline—replaying one never restarts the others.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setGlobalModuleTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
          >
            {globalModuleTheme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-cyan-300" />
            )}
            All Cards: {globalModuleTheme === 'dark' ? 'Dark' : 'Light'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {MODULE_SPECS.map((spec) => (
            <ModuleLogoCard key={spec.id} spec={spec} globalTheme={globalModuleTheme} />
          ))}
        </div>
      </section>

      {/* Colour Palette & Typography */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-white/10 bg-[#050B18] p-6 lg:col-span-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#00D4FF]">
            Colour System
          </p>
          <h3 className="mt-1 font-display text-xl font-bold text-white">
            Core RailAI 2.0 Palette
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PALETTE.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                onClick={() => handleCopy(swatch.hex)}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#091629] p-3 text-left transition hover:border-[#00D4FF]/45"
              >
                <span
                  className="h-12 w-12 shrink-0 rounded-xl border border-white/20"
                  style={{ backgroundColor: swatch.hex }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{swatch.name}</span>
                    {copiedHex === swatch.hex ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </div>
                  <p className="font-mono text-xs text-[#00D4FF]">{swatch.hex}</p>
                  <p className="truncate text-[11px] text-slate-400">{swatch.role}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#050B18] p-6 lg:col-span-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#00D4FF]">
            Typography System
          </p>
          <h3 className="mt-1 font-display text-xl font-bold text-white">
            Sora • Space Grotesk • Inter
          </h3>
          <div className="mt-4 space-y-4">
            <div className="rounded-2xl border border-white/10 bg-[#091629] p-4">
              <p className="text-[10px] uppercase tracking-widest text-slate-400">
                Wordmark &amp; Headlines — Space Grotesk
              </p>
              <p className="mt-1 font-display text-3xl font-bold tracking-tight text-white">
                Rail<span className="text-[#00D4FF]">AI</span> 2.0
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#091629] p-4">
              <p className="text-[10px] uppercase tracking-widest text-slate-400">
                Display Accent — Sora
              </p>
              <p className="mt-1 font-sora text-lg font-semibold text-slate-100">
                Intelligence Behind Every Railway Prediction.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#091629] p-4">
              <p className="text-[10px] uppercase tracking-widest text-slate-400">
                UI &amp; Labels — Inter
              </p>
              <p className="mt-1 text-xs uppercase tracking-[0.16em] text-[#B8C5D6]">
                INTELLIGENT RAILWAY PREDICTION PLATFORM
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Independence Notice & Developer Usage Docs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-amber-400/20 bg-amber-500/5 p-6">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="space-y-2 text-xs leading-relaxed text-amber-100/90">
              <h3 className="font-display text-base font-bold text-amber-300">
                Original Identity &amp; Independence Notice
              </h3>
              <p>
                RailAI 2.0 is an independent academic and engineering project inspired by railway
                heritage using original locomotive, track, and neural-network vector geometry. It
                does <strong>not</strong> copy, trace, or modify the official Indian Railways emblem
                and is <strong>not</strong> an official Indian Railways or CRIS product.
              </p>
              <p className="font-semibold text-white">
                &ldquo;RailAI 2.0 – Intelligence Behind Every Railway Prediction.&rdquo;
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#050B18] p-6">
          <div className="flex items-center gap-2 text-[#00D4FF]">
            <Code2 className="h-4 w-4" />
            <h3 className="font-display text-base font-bold text-white">
              Component Usage Guide
            </h3>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-[#091629] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
{`import { RailAILogo, ExplainableAILogo } from '@/components/logos';

// Main logo variants: 'horizontal' | 'compact' | 'icon' | 'monochrome'
<RailAILogo variant="horizontal" theme="dark" size={48} autoPlay />

// Independent module logo with ref controller
const ref = useRef<LogoControllerHandle>(null);
<ExplainableAILogo ref={ref} size={72} theme="dark" />
// Controls: ref.current?.play() | pause() | replay() | showStatic()`}
          </pre>
        </section>
      </div>
    </div>
  );
};

export default BrandIdentityStudio;
