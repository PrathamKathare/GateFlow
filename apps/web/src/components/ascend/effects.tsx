'use client';

import Lenis from 'lenis';
import { useEffect, useRef } from 'react';

/** The fixed planet, smooth scrolling and the staggered reveal. */
export function AscendEffects() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cancelled = false;
    let removePlanet: (() => void) | undefined;

    // Loaded after the page, so Three.js never delays the text.
    import('./scene')
      .then(({ mountPlanet }) => {
        if (!cancelled && host.current) removePlanet = mountPlanet(host.current);
      })
      .catch((error: unknown) => {
        // Without WebGL the page is shown over its plain background.
        console.warn('3D background unavailable', error);
      });

    let lenis: Lenis | undefined;
    let frame = 0;
    if (!reducedMotion) {
      lenis = new Lenis({ duration: 1.15, smoothWheel: true, touchMultiplier: 1.5, anchors: true });
      const raf = (time: number) => {
        lenis?.raf(time);
        frame = requestAnimationFrame(raf);
      };
      frame = requestAnimationFrame(raf);
    }

    const elements = document.querySelectorAll('[data-reveal]');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.18, rootMargin: '0px 0px -8% 0px' },
    );
    for (const element of elements) {
      if (reducedMotion) element.classList.add('in');
      else observer.observe(element);
    }

    return () => {
      cancelled = true;
      removePlanet?.();
      cancelAnimationFrame(frame);
      lenis?.destroy();
      observer.disconnect();
    };
  }, []);

  return <div ref={host} aria-hidden className="planet-canvas" />;
}
