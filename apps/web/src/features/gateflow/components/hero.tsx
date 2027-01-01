'use client';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import dynamic from 'next/dynamic';
import { useRef } from 'react';
import { LINKS } from '../config';
import { SEND_EVENT } from '../lib/events';

const SignalCore = dynamic(() => import('./signal-core'), {
  ssr: false,
  loading: () => <div className="gateflow-core-fallback" />,
});

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 160]);
  const opacity = useTransform(scrollYProgress, [0, 0.9], [1, reduced ? 1 : 0.2]);

  const send = () => {
    const target = document.getElementById('gateflow-simulator');
    target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    target?.focus({ preventScroll: true });
    window.dispatchEvent(new Event(SEND_EVENT));
  };

  return (
    <section ref={ref} className="gateflow-hero">
      <div className="gateflow-hero-grid" />
      <div className="gateflow-hero-core">
        <SignalCore />
      </div>
      <motion.div className="gateflow-hero-copy" style={{ y, opacity }}>
        <span className="gateflow-eyebrow">API gateway · rate limiter</span>
        <h1>
          Every request <span>meets the gate.</span>
        </h1>
        <p>
          A distributed API gateway with five rate-limiting algorithms and one shared limit,
          enforced atomically in Redis.
        </p>
        <div className="gateflow-actions">
          <button className="gateflow-button" onClick={send}>
            Send 5,000 requests <ArrowDown size={16} />
          </button>
          <a className="gateflow-link" href={LINKS.github}>
            View source <ArrowUpRight size={14} />
          </a>
        </div>
      </motion.div>
      <p className="gateflow-legend">
        <span className="allowed">● allowed</span>
        <span className="rejected">✕ rejected</span>
        <span>illustration</span>
      </p>
    </section>
  );
}
