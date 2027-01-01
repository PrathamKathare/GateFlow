'use client';
import { useInView, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { BENCHMARK } from '../config';

const COLUMNS = 100;
const CELL = 6;

/** 5,000 dots: one per request of the accuracy run, admitted ones first. */
function Dots() {
  const ref = useRef<HTMLCanvasElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  const reduced = useReducedMotion();
  const rows = BENCHMARK.sent / COLUMNS;

  useEffect(() => {
    const context = ref.current?.getContext('2d');
    if (!context || !seen) return;
    let drawn = 0;
    let frame = 0;
    const draw = () => {
      const end = reduced ? BENCHMARK.sent : Math.min(BENCHMARK.sent, drawn + 90);
      for (; drawn < end; drawn += 1) {
        const x = (drawn % COLUMNS) * CELL;
        const y = Math.floor(drawn / COLUMNS) * CELL;
        if (drawn < BENCHMARK.admitted) {
          context.fillStyle = '#3DF5B0';
          context.fillRect(x + 1, y + 1, 4, 4);
        } else {
          // Smaller and hollow-looking: told apart by shape as well as colour.
          context.fillStyle = '#FF4D5E';
          context.fillRect(x + 2, y + 2, 2, 2);
        }
      }
      if (drawn < BENCHMARK.sent) frame = requestAnimationFrame(draw);
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [seen, reduced]);

  return (
    <canvas
      ref={ref}
      width={COLUMNS * CELL}
      height={rows * CELL}
      role="img"
      aria-label="5,000 dots, one per request: 1,000 admitted and 4,000 rejected"
    />
  );
}

export function Telemetry() {
  const n = (value: number) => value.toLocaleString('en-US');
  return (
    <section className="gateflow-section" id="gateflow-results">
      <div className="gateflow-section-top">
        <span className="gateflow-eyebrow">03 / Measured</span>
      </div>
      <h2>The limit held exactly.</h2>
      <p className="gateflow-lead">
        {n(BENCHMARK.sent)} requests from {BENCHMARK.users} concurrent users against a limit of{' '}
        {n(BENCHMARK.admitted)}: exactly {n(BENCHMARK.admitted)} were admitted.
      </p>
      <div className="gateflow-results">
        <figure>
          <Dots />
          <figcaption>
            <span className="allowed">■ {n(BENCHMARK.admitted)} admitted</span>
            <span className="rejected">▪ {n(BENCHMARK.sent - BENCHMARK.admitted)} rejected</span>
          </figcaption>
        </figure>
        <div>
          <p className="gateflow-eyebrow">A second run, with a limit never reached</p>
          <dl>
            <div>
              <dt>Throughput</dt>
              <dd>{BENCHMARK.requestsPerSecond} req/s</dd>
            </div>
            <div>
              <dt>Latency</dt>
              <dd>{BENCHMARK.p95} p95</dd>
            </div>
            <div>
              <dt>Errors</dt>
              <dd>{BENCHMARK.failures} failures</dd>
            </div>
          </dl>
        </div>
      </div>
      <p className="gateflow-note">
        Local load test: 3 gateways behind Nginx on one machine, which also ran the load generator,
        Redis, PostgreSQL and the upstream.
      </p>
    </section>
  );
}
