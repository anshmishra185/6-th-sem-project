import React, { useEffect, useRef } from 'react';
import { ensureGsapPlugins, gsap, prefersReducedMotion } from '../animations/gsapConfig';
import { FloatingNavbar } from '../components/landing/FloatingNavbar';
import { LandingFooter } from '../components/landing/LandingFooter';
import { HeroSection } from '../sections/HeroSection';
import { RouteIntelligenceSection } from '../sections/RouteIntelligenceSection';
import { ProblemSection } from '../sections/ProblemSection';
import { SolutionSection } from '../sections/SolutionSection';
import { TechnologyShowcase } from '../sections/TechnologyShowcase';
import { HowItWorksSection } from '../sections/HowItWorksSection';
import { BentoFeaturesSection } from '../sections/BentoFeaturesSection';
import { AnalyticsShowcase } from '../sections/AnalyticsShowcase';
import { RailwayGallerySection } from '../sections/RailwayGallerySection';
import { CtaSection } from '../sections/CtaSection';

export const LandingPage: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    ensureGsapPlugins();
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      // 1. Cinematic Hero entrance timeline
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('.landing-nav', { y: -24, opacity: 0, duration: 0.7 })
        .from(
          '.hero-bg-reveal',
          { clipPath: 'inset(8% 0% 8% 0%)', duration: 1.0, ease: 'power2.inOut' },
          '-=0.45'
        )
        .from('.hero-train-img', { scale: 1.16, opacity: 0.15, duration: 1.2 }, '-=0.9')
        .from('.hero-badge', { y: 16, opacity: 0, duration: 0.5 }, '-=0.7')
        .from('.hero-word', { y: 38, opacity: 0, duration: 0.7, stagger: 0.09 }, '-=0.4')
        .from('.hero-subtitle', { y: 20, opacity: 0, duration: 0.55 }, '-=0.35')
        .from('.hero-ctas', { y: 18, opacity: 0, duration: 0.5 }, '-=0.3')
        .from('.hero-meta', { opacity: 0, duration: 0.45 }, '-=0.25')
        .from('.hero-card-layer', { x: 42, opacity: 0, duration: 0.85 }, '-=0.9')
        .from('.hero-scroll', { opacity: 0, y: 10, duration: 0.45 }, '-=0.3');

      // 2. Scroll-triggered card reveals
      gsap.utils.toArray<HTMLElement>('.reveal-card').forEach((el, idx) => {
        gsap.from(el, {
          y: 34,
          opacity: 0,
          duration: 0.7,
          delay: (idx % 3) * 0.06,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });

      // 3. Process timeline stagger
      gsap.from('.timeline-step', {
        y: 30,
        opacity: 0,
        duration: 0.65,
        stagger: 0.12,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '#how-it-works',
          start: 'top 76%',
          once: true,
        },
      });

      // 4. Route corridor progress line
      gsap.from('.route-progress-line', {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 1.4,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '#route-intel',
          start: 'top 78%',
          once: true,
        },
      });

      // 5. Animated GSAP counters
      gsap.utils.toArray<HTMLElement>('.gsap-counter').forEach((el) => {
        const target = Number(el.dataset.target || '0');
        const suffix = el.dataset.suffix || '';
        const counter = { val: 0 };
        gsap.to(counter, {
          val: target,
          duration: 1.6,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true,
          },
          onUpdate: () => {
            el.textContent = `${new Intl.NumberFormat('en-IN').format(
              Math.round(counter.val)
            )}${suffix}`;
          },
        });
      });

      // 6. Clip-path image reveal
      gsap.utils.toArray<HTMLElement>('.clip-reveal').forEach((el) => {
        gsap.from(el, {
          clipPath: 'inset(0% 18% 0% 0%)',
          opacity: 0.4,
          duration: 1.0,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 82%',
            once: true,
          },
        });
      });

      // 7. Subtle vertical parallax on real railway backdrops
      gsap.utils.toArray<HTMLElement>('.parallax-img').forEach((el) => {
        gsap.fromTo(
          el,
          { yPercent: -6 },
          {
            yPercent: 6,
            ease: 'none',
            scrollTrigger: {
              trigger: el.parentElement || el,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.7,
            },
          }
        );
      });

      // 8. Horizontal gallery scroll drift
      const gallerySection = document.querySelector('.gallery-section');
      const galleryTrack = document.querySelector('.gallery-track');
      if (gallerySection && galleryTrack) {
        gsap.to(galleryTrack, {
          x: -180,
          ease: 'none',
          scrollTrigger: {
            trigger: gallerySection,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.9,
          },
        });
      }
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div
      ref={rootRef}
      className="min-h-screen w-full overflow-x-clip bg-[#050B18] text-white antialiased selection:bg-[#00D4FF]/30 selection:text-white"
    >
      <FloatingNavbar />
      <main>
        <HeroSection />
        <RouteIntelligenceSection />
        <ProblemSection />
        <SolutionSection />
        <TechnologyShowcase />
        <HowItWorksSection />
        <BentoFeaturesSection />
        <AnalyticsShowcase />
        <RailwayGallerySection />
        <CtaSection />
      </main>
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
