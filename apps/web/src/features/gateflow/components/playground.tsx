'use client';
import type { AlgorithmName } from '@gateflow/rate-limiter';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SEND_EVENT } from '../lib/events';
import {
  createRun,
  playback,
  SCENARIOS,
  totalRequests,
  WINDOW_MS,
  type Run,
  type ScenarioId,
} from '../lib/simulation';
import { AlgorithmState } from './algorithm-state';
import { SimulatorCanvas, type Traffic } from './simulator-canvas';

const ALGORITHMS: { id: AlgorithmName; name: string; tradeoff: string }[] = [
  {
    id: 'fixed_window',
    name: 'Fixed window',
    tradeoff: 'Cheapest to run, but twice the limit can slip through around a window boundary.',
  },
  {
    id: 'sliding_log',
    name: 'Sliding log',
    tradeoff: 'Exact, but it stores a timestamp for every admitted request.',
  },
  {
    id: 'sliding_counter',
    name: 'Sliding counter',
    tradeoff:
      'Two numbers instead of a log, at the price of an estimate that assumes the last window was evenly spread.',
  },
  {
    id: 'token_bucket',
    name: 'Token bucket',
    tradeoff: 'Welcomes bursts up to the size of the bucket while holding the average rate.',
  },
  {
    id: 'leaky_bucket',
    name: 'Leaky bucket',
    tradeoff: 'Releases admitted requests at a steady pace, so the back of a burst has to wait.',
  },
];

type Status = 'ready' | 'running' | 'paused' | 'done';

const snapshot = (run: Run, clock: number) => ({
  sent: run.sent,
  allowed: run.allowed,
  rejected: run.rejected,
  clock,
  view: run.view(clock),
});

/** What the screen shows before anything has been sent. */
const fresh = (name: AlgorithmName, id: ScenarioId) =>
  snapshot(createRun(name, id), SCENARIOS[id].groups[0]?.at ?? 0);

export function Playground({ scripts }: { scripts: Record<AlgorithmName, string> }) {
  const reduced = useReducedMotion();
  const [algorithm, setAlgorithm] = useState<AlgorithmName>('fixed_window');
  const [scenario, setScenario] = useState<ScenarioId>('burst');
  const [status, setStatus] = useState<Status>('ready');
  const [shown, setShown] = useState(() => fresh('fixed_window', 'burst'));
  const run = useRef<Run | null>(null);
  const elapsed = useRef(0);
  const traffic = useRef<Traffic>({ queue: [], paused: false, generation: 0 });

  const reset = useCallback((name: AlgorithmName, id: ScenarioId) => {
    run.current = null;
    elapsed.current = 0;
    traffic.current.generation += 1;
    traffic.current.queue = [];
    traffic.current.paused = false;
    setAlgorithm(name);
    setScenario(id);
    setStatus('ready');
    setShown(fresh(name, id));
  }, []);

  const start = useCallback(
    (name: AlgorithmName, id: ScenarioId) => {
      reset(name, id);
      const next = createRun(name, id);
      run.current = next;
      if (reduced) {
        // No animation: work out the whole run and show where it ends.
        next.sendUntil(totalRequests(id));
        setShown(snapshot(next, SCENARIOS[id].groups.at(-1)?.at ?? 0));
        setStatus('done');
      } else setStatus('running');
    },
    [reduced, reset],
  );

  useEffect(() => {
    const send = () => {
      start(algorithm, 'burst');
    };
    window.addEventListener(SEND_EVENT, send);
    return () => {
      window.removeEventListener(SEND_EVENT, send);
    };
  }, [algorithm, start]);

  useEffect(() => {
    traffic.current.paused = status === 'paused';
    if (status !== 'running') return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const current = run.current;
      if (!current) return;
      elapsed.current += Math.min(50, now - last);
      last = now;
      const { sent, clock, done } = playback(scenario, elapsed.current);
      traffic.current.queue.push(...current.sendUntil(sent));
      setShown(snapshot(current, clock));
      if (done) setStatus('done');
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [status, scenario]);

  const chosen = ALGORITHMS.find((item) => item.id === algorithm);

  return (
    <section className="gateflow-section" id="gateflow-simulator" tabIndex={-1}>
      <div className="gateflow-section-top">
        <span className="gateflow-eyebrow">02 / Try the limits</span>
        <span className="gateflow-tag">In-browser simulation</span>
      </div>
      <h2>Same traffic. Five answers.</h2>
      <p className="gateflow-lead">
        These are GateFlow&rsquo;s own algorithm functions running on a virtual clock in your
        browser. Nothing is sent to a server.
      </p>

      <div className="gateflow-sim">
        <div className="gateflow-tabs" role="group" aria-label="Algorithm">
          {ALGORITHMS.map((item) => (
            <button
              key={item.id}
              aria-pressed={item.id === algorithm}
              onClick={() => {
                reset(item.id, scenario);
              }}
            >
              {item.name}
            </button>
          ))}
        </div>
        <div className="gateflow-controls">
          <div role="group" aria-label="Scenario">
            {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => (
              <button
                key={id}
                aria-pressed={id === scenario}
                onClick={() => {
                  reset(algorithm, id);
                }}
              >
                {SCENARIOS[id].label}
              </button>
            ))}
          </div>
          <div>
            <button
              className="gateflow-primary"
              onClick={() => {
                if (status === 'running') setStatus('paused');
                else if (status === 'paused') setStatus('running');
                else start(algorithm, scenario);
              }}
            >
              {status === 'running' ? <Pause size={15} /> : <Play size={15} />}
              {status === 'running'
                ? 'Pause'
                : status === 'paused'
                  ? 'Resume'
                  : status === 'done'
                    ? 'Run again'
                    : 'Run'}
            </button>
            <button
              onClick={() => {
                reset(algorithm, scenario);
              }}
            >
              <RotateCcw size={15} /> Reset
            </button>
          </div>
        </div>
        <p className="gateflow-note">{SCENARIOS[scenario].summary}</p>

        <dl className="gateflow-counters">
          <div>
            <dt>Sent</dt>
            <dd>{shown.sent.toLocaleString('en-US')}</dd>
          </div>
          <div className="allowed">
            <dt>● Allowed</dt>
            <dd>{shown.allowed.toLocaleString('en-US')}</dd>
          </div>
          <div className="rejected">
            <dt>✕ Rejected (429)</dt>
            <dd>{shown.rejected.toLocaleString('en-US')}</dd>
          </div>
        </dl>
        <p className="gateflow-sr" role="status">
          {status === 'done'
            ? `Finished: ${String(shown.allowed)} allowed, ${String(shown.rejected)} rejected.`
            : ''}
        </p>

        <SimulatorCanvas traffic={traffic} />

        <div className="gateflow-sim-body">
          <div className="gateflow-state">
            <h3>
              <i className="gateflow-redis-mark" aria-hidden="true" /> State held in Redis
              <span>clock {(shown.clock / WINDOW_MS).toFixed(2)} windows</span>
            </h3>
            <AlgorithmState view={shown.view} />
            <p className="gateflow-tradeoff">{chosen?.tradeoff}</p>
          </div>
          <figure className="gateflow-code">
            <figcaption>Lua run by Redis (excerpt)</figcaption>
            <pre tabIndex={0}>
              <code>{scripts[algorithm]}</code>
            </pre>
          </figure>
        </div>
      </div>
    </section>
  );
}
