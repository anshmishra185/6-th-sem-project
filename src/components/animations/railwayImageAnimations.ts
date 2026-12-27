import { ensureGsapPlugins, gsap, prefersReducedMotion } from '../../animations/gsapConfig';

export interface ModuleRevealOptions {
  useScrollTrigger?: boolean;
  delay?: number;
}

/**
 * Applies a refined, studio-grade GSAP 3 photographic entrance sequence:
 * - Clip-path curtain image reveal
 * - Subtle settle scale on the railway photograph
 * - Animated accent sweep line
 * - Staggered title, badge, and caption reveals
 * - Subtle scroll-linked parallax movement
 *
 * Always wrapped in gsap.context() by the calling component for clean unmount.
 */
export function runModuleVisualReveal(
  root: HTMLElement,
  options: ModuleRevealOptions = {}
): void {
  ensureGsapPlugins();
  if (prefersReducedMotion()) return;

  const { useScrollTrigger = false, delay = 0 } = options;
  const img = root.querySelector('.mv-photo');
  const frame = root.querySelector('.mv-clip-frame');
  const accentLine = root.querySelector('.mv-accent-line');
  const textItems = root.querySelectorAll('.mv-text-reveal');

  const triggerConfig = useScrollTrigger
    ? {
        trigger: root,
        start: 'top 88%',
        once: true,
      }
    : undefined;

  const tl = gsap.timeline({
    delay,
    scrollTrigger: triggerConfig,
    defaults: { ease: 'power3.out' },
  });

  if (frame) {
    tl.fromTo(
      frame,
      { clipPath: 'inset(6% 0% 6% 0%)', opacity: 0.7 },
      { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.85 }
    );
  }

  if (img) {
    tl.fromTo(
      img,
      { scale: 1.09 },
      { scale: 1.01, duration: 1.15, ease: 'power2.out' },
      '<'
    );
  }

  if (accentLine) {
    tl.fromTo(
      accentLine,
      { scaleX: 0, transformOrigin: 'left center' },
      { scaleX: 1, duration: 0.7, ease: 'power2.inOut' },
      '-=0.75'
    );
  }

  if (textItems.length > 0) {
    tl.fromTo(
      textItems,
      { y: 16, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.55, stagger: 0.08 },
      '-=0.58'
    );
  }

  // Subtle vertical parallax on the authentic photograph while scrolling
  if (img) {
    gsap.fromTo(
      img,
      { yPercent: -3.5 },
      {
        yPercent: 3.5,
        ease: 'none',
        scrollTrigger: {
          trigger: root,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.65,
        },
      }
    );
  }
}
