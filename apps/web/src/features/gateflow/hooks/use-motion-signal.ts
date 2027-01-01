'use client';
import { useEffect, useRef } from 'react';

/** Scroll speed and pointer position, kept outside React state so nothing re-renders. */
export function useMotionSignal() {
  const signal = useRef({ velocity: 0, x: 0, y: 0 });
  useEffect(() => {
    let lastScroll = scrollY;
    let lastTime = performance.now();
    const scroll = () => {
      const now = performance.now();
      const velocity = (scrollY - lastScroll) / Math.max(16, now - lastTime);
      signal.current.velocity = Math.max(-3, Math.min(3, velocity));
      lastScroll = scrollY;
      lastTime = now;
    };
    const pointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      signal.current.x = (event.clientX / innerWidth) * 2 - 1;
      signal.current.y = (event.clientY / innerHeight) * 2 - 1;
    };
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('pointermove', pointer, { passive: true });
    return () => {
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('pointermove', pointer);
    };
  }, []);
  return signal;
}
