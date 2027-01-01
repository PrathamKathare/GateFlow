'use client';
import { motion, useReducedMotion } from 'motion/react';
import { EDGES, isRedisEdge, NARROW, NODES, WIDE } from '../lib/story';

export type FailMode = 'closed' | 'open';

interface Props {
  chapter: number;
  mode: FailMode;
  narrow: boolean;
  selected: number;
  onSelect: (node: number) => void;
}

const AMBER = '#FFB547';
const RED = '#FF4D5E';
const MINT = '#3DF5B0';

export function Network({ chapter, mode, narrow, selected, onSelect }: Props) {
  const reduced = useReducedMotion();
  const points = narrow ? NARROW : (WIDE[chapter] ?? NARROW);
  const [width, height] = narrow ? [360, 400] : [880, 440];
  const broken = chapter === 2;
  const transition = { duration: reduced ? 0 : 0.9 };
  const at = (node: number) => points[node] ?? [0, 0];

  return (
    <div
      className="gateflow-network"
      style={{ aspectRatio: `${String(width)} / ${String(height)}` }}
    >
      <svg
        viewBox={`0 0 ${String(width)} ${String(height)}`}
        role="img"
        aria-label="Clients reach Nginx, which spreads requests over three gateways. All three share Redis and forward to the upstream API."
      >
        {EDGES.map((edge) => {
          const [from, to] = edge;
          const [x1, y1] = at(from);
          const [x2, y2] = at(to);
          const d = `M ${String(x1)} ${String(y1)} L ${String(x2)} ${String(y2)}`;
          const redis = isRedisEdge(edge);
          const down = broken && redis;
          // Fail-closed stops traffic at the gateways; fail-open lets it through unchecked.
          const stopped = broken && mode === 'closed' && to === 6;
          const color = down ? RED : redis ? AMBER : MINT;
          return (
            <g key={`${String(from)}-${String(to)}`}>
              <motion.path
                initial={false}
                animate={{ d, opacity: stopped ? 0.12 : down ? 0.8 : 0.28 }}
                transition={transition}
                stroke={color}
                strokeDasharray={down ? '3 9' : undefined}
                strokeWidth="1.5"
                fill="none"
              />
              {!down && !stopped && (
                <motion.path
                  initial={false}
                  animate={{ d }}
                  transition={transition}
                  stroke={broken && mode === 'open' && to === 6 ? AMBER : color}
                  strokeWidth={redis && chapter === 1 ? 3 : 2}
                  strokeDasharray={redis && chapter === 1 ? '16 30' : '5 60'}
                  className="gateflow-flow"
                  fill="none"
                />
              )}
              {down && (
                <text
                  x={(x1 + x2) / 2}
                  y={(y1 + y2) / 2 + 5}
                  fill={RED}
                  textAnchor="middle"
                  fontSize="16"
                >
                  ✕
                </text>
              )}
            </g>
          );
        })}
        {NODES.map((node, i) => {
          const [x, y] = at(i);
          const redis = i === 5;
          const stroke = redis ? (broken ? RED : AMBER) : selected === i ? MINT : '#8795A1';
          return (
            <motion.g key={node.label} initial={false} animate={{ x, y }} transition={transition}>
              {redis ? (
                // Redis is a square: shared state has its own shape as well as its colour.
                <rect
                  x="-22"
                  y="-22"
                  width="44"
                  height="44"
                  fill="#0A0D12"
                  stroke={stroke}
                  strokeWidth="2"
                />
              ) : (
                <circle
                  r="22"
                  fill="#0A0D12"
                  stroke={stroke}
                  strokeWidth={selected === i ? 3 : 1.5}
                />
              )}
              <text y="4" textAnchor="middle" fill="#E9EEF2" fontSize="11">
                {i >= 2 && i <= 4 ? `G${String(i - 1)}` : redis ? (broken ? 'down' : 'Lua') : ''}
              </text>
              <text y="40" textAnchor="middle" fill="#E9EEF2" fontSize="12">
                {node.label}
              </text>
            </motion.g>
          );
        })}
      </svg>
      {NODES.map((node, i) => {
        const [x, y] = at(i);
        return (
          <button
            key={node.label}
            className="gateflow-node"
            aria-label={`Explain ${node.label}`}
            aria-pressed={selected === i}
            style={{ left: `${String((x / width) * 100)}%`, top: `${String((y / height) * 100)}%` }}
            onClick={() => {
              onSelect(i);
            }}
          />
        );
      })}
    </div>
  );
}
