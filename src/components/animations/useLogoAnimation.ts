import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { ForwardedRef, RefObject } from 'react';
import { gsap, prefersReducedMotion } from '../../animations/gsapConfig';
import type { LogoControllerHandle, LogoPlaybackState } from '../logos/types';

/**
 * Prepares all SVG geometry elements inside a container with stroke-dash drawing lengths.
 */
export function prepareStrokeDraw(elements: Element[]): void {
  elements.forEach((el) => {
    const geom = el as SVGGeometryElement;
    if (typeof geom.getTotalLength === 'function') {
      const length = geom.getTotalLength();
      gsap.set(el, {
        strokeDasharray: length,
        strokeDashoffset: length,
      });
    }
  });
}

export interface UseLogoAnimationOptions {
  svgRef: RefObject<SVGSVGElement | null>;
  buildTimeline: (tl: gsap.core.Timeline, svg: SVGSVGElement) => void;
  autoPlay?: boolean;
  isStatic?: boolean;
  onStateChange?: (state: LogoPlaybackState) => void;
  forwardedRef?: ForwardedRef<LogoControllerHandle>;
}

/**
 * Reusable GSAP 3 logo animation controller.
 * - Uses gsap.context() for clean React StrictMode unmount/revert safety
 * - Respects prefers-reduced-motion automatically
 * - Guarantees independent timelines per logo instance
 */
export function useLogoAnimation({
  svgRef,
  buildTimeline,
  autoPlay = true,
  isStatic = false,
  onStateChange,
  forwardedRef,
}: UseLogoAnimationOptions): LogoControllerHandle & {
  handleHoverEnter: () => void;
  handleFocus: () => void;
  handleClick: () => void;
} {
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [state, setState] = useState<LogoPlaybackState>(isStatic ? 'static' : 'idle');

  const updateState = useCallback(
    (next: LogoPlaybackState) => {
      setState(next);
      onStateChange?.(next);
    },
    [onStateChange]
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const reduced = prefersReducedMotion();
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: 'power2.out' },
        onStart: () => updateState('playing'),
        onComplete: () => updateState('completed'),
      });

      buildTimeline(tl, svg);
      tlRef.current = tl;

      if (isStatic || reduced) {
        tl.progress(1).pause();
        updateState('static');
      } else if (autoPlay) {
        tl.play(0);
      } else {
        tl.progress(1).pause();
        updateState('idle');
      }
    }, svg);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
    // buildTimeline is intentionally created per component with stable DOM selectors
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, isStatic]);

  const play = useCallback(() => {
    const tl = tlRef.current;
    if (!tl || isStatic || prefersReducedMotion()) return;
    if (tl.progress() >= 0.99) {
      tl.restart();
    } else {
      tl.play();
    }
    updateState('playing');
  }, [isStatic, updateState]);

  const pause = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    tl.pause();
    updateState('paused');
  }, [updateState]);

  const replay = useCallback(() => {
    const tl = tlRef.current;
    if (!tl || isStatic || prefersReducedMotion()) return;
    tl.restart();
    updateState('playing');
  }, [isStatic, updateState]);

  const showStatic = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    tl.progress(1).pause();
    updateState('static');
  }, [updateState]);

  const handleHoverEnter = useCallback(() => {
    if (isStatic || prefersReducedMotion()) return;
    const tl = tlRef.current;
    if (tl && !tl.isActive()) {
      tl.restart();
      updateState('playing');
    }
  }, [isStatic, updateState]);

  const handleFocus = useCallback(() => {
    if (isStatic || prefersReducedMotion()) return;
    const tl = tlRef.current;
    if (tl && !tl.isActive()) {
      tl.restart();
      updateState('playing');
    }
  }, [isStatic, updateState]);

  const handleClick = useCallback(() => {
    if (isStatic || prefersReducedMotion()) return;
    const tl = tlRef.current;
    if (tl) {
      tl.restart();
      updateState('playing');
    }
  }, [isStatic, updateState]);

  const controller: LogoControllerHandle = {
    play,
    pause,
    replay,
    showStatic,
    state,
  };

  useImperativeHandle(forwardedRef, () => controller, [
    play,
    pause,
    replay,
    showStatic,
    state,
  ]);

  return { ...controller, handleHoverEnter, handleFocus, handleClick };
}
