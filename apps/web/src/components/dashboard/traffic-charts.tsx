'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatTime, OUTCOMES } from '@/lib/outcomes';
import type { Analytics } from '@/lib/projects';

const GRID = '#1c2540';
const SURFACE = '#0a0f1f';
const tick = { fill: '#9aa6c4', fontSize: 12 };

const tooltip = {
  contentStyle: { background: SURFACE, border: `1px solid ${GRID}`, borderRadius: 12 },
  labelStyle: { color: '#f3f6ff' },
  itemStyle: { color: '#f3f6ff' },
};

export function TrafficCharts({ data }: { data: Analytics }) {
  const points = data.series.map((p) => ({ ...p, label: formatTime(p.time, data.range) }));
  const minutes = data.bucketSeconds / 60;
  return (
    <>
      <figure className="card p-4!">
        <figcaption className="font-semibold">
          Requests per {minutes === 1 ? 'minute' : `${String(minutes)} minutes`} (UTC)
        </figcaption>
        <ul className="mt-2 flex flex-wrap gap-3 text-sm text-muted">
          {OUTCOMES.map((o) => (
            <li key={o.key} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: o.color }} />
              {o.label}
            </li>
          ))}
        </ul>
        <div className="mt-3 h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} barCategoryGap={1}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={tick} tickLine={false} minTickGap={32} />
              <YAxis
                tick={tick}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                width={40}
              />
              <Tooltip {...tooltip} cursor={{ fill: 'rgb(255 255 255 / 0.06)' }} />
              {OUTCOMES.map((o) => (
                <Bar
                  key={o.key}
                  dataKey={o.key}
                  name={o.label}
                  stackId="all"
                  fill={o.color}
                  maxBarSize={24}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </figure>

      <figure className="card p-4!">
        <figcaption className="font-semibold">95th percentile latency, ms (UTC)</figcaption>
        <div className="mt-3 h-48">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={tick} tickLine={false} minTickGap={32} />
              <YAxis tick={tick} tickLine={false} axisLine={false} width={40} />
              <Tooltip {...tooltip} />
              <Line
                dataKey="p95Ms"
                name="p95 (ms)"
                stroke="#338ced"
                strokeWidth={2}
                // Dots, so a lone point between quiet periods stays visible.
                dot={{ r: 3, fill: '#338ced', stroke: SURFACE }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </figure>
    </>
  );
}
