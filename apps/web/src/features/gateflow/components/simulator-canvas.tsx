'use client';
import { useEffect, useRef, type RefObject } from 'react';

export interface Traffic {
  /** Outcomes waiting to be drawn; the canvas empties it. */
  queue: boolean[];
  paused: boolean;
  /** Bumped on reset, to clear what is in flight. */
  generation: number;
}

// One dot stands for this many requests: 5,000 separate dots would be a smear.
const PER_DOT = 10;
const MINT = '#3DF5B0';
const RED = '#FF4D5E';
const INK = '#E9EEF2';

interface Dot {
  allowed: boolean;
  lane: number;
  age: number;
}

export function SimulatorCanvas({ traffic }: { traffic: RefObject<Traffic> }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    let frame = 0;
    let last = performance.now();
    let generation = traffic.current.generation;
    let dots: Dot[] = [];
    let spawned = 0;
    const waiting = { yes: 0, no: 0 };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const delta = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { current } = traffic;
      if (current.generation !== generation) {
        generation = current.generation;
        dots = [];
        waiting.yes = waiting.no = 0;
      }
      for (const allowed of current.queue.splice(0)) {
        const key = allowed ? 'yes' : 'no';
        waiting[key] += 1;
        if (waiting[key] >= PER_DOT) {
          waiting[key] -= PER_DOT;
          spawned += 1;
          // A golden-ratio step spreads dots evenly without randomness.
          dots.push({ allowed, lane: (spawned * 0.618) % 1, age: 0 });
        }
      }

      const ratio = Math.min(devicePixelRatio, 1.5);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      const gate = width * 0.6;
      const middle = height / 2;
      context.strokeStyle = INK;
      context.globalAlpha = 0.9;
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(gate, middle, 11, height * 0.4, 0, 0, Math.PI * 2);
      context.stroke();
      context.font = '11px monospace';
      context.fillStyle = INK;
      context.globalAlpha = 0.6;
      context.fillText('GATE', gate - 13, height - 6);

      if (!current.paused) for (const dot of dots) dot.age += delta;
      dots = dots.filter((dot) => dot.age < 1.7);
      for (const dot of dots) {
        const from = height * (0.08 + dot.lane * 0.84);
        const through = middle + (dot.lane - 0.5) * height * 0.5;
        const approach = Math.min(1, dot.age / 0.8);
        let x = gate * approach;
        let y = from + (through - from) * approach * approach;
        let alpha = 1;
        const after = Math.max(0, dot.age - 0.8) / 0.9;
        if (after > 0) {
          if (dot.allowed) x = gate + (width - gate) * after;
          else {
            x = gate - gate * 0.35 * after;
            y = through + (dot.lane - 0.5) * height * after + 30 * after * after;
            alpha = 1 - after;
          }
        }
        context.globalAlpha = alpha;
        context.strokeStyle = context.fillStyle = after === 0 ? INK : dot.allowed ? MINT : RED;
        context.beginPath();
        if (after > 0 && !dot.allowed) {
          // A cross, so rejection does not depend on seeing red.
          context.moveTo(x - 3, y - 3);
          context.lineTo(x + 3, y + 3);
          context.moveTo(x + 3, y - 3);
          context.lineTo(x - 3, y + 3);
          context.stroke();
          if (dot.lane < 0.015) context.fillText('429', x + 6, y - 4);
        } else {
          context.arc(x, y, 2.6, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [traffic]);

  return <canvas ref={ref} className="gateflow-sim-canvas" aria-hidden="true" />;
}
