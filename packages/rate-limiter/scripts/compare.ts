/** Prints how each algorithm treats the same traffic, plus cost per decision. */
import { algorithmNames, createMemoryLimiter, type AlgorithmName } from '../src/index.js';

const rule = { limit: 100, windowMs: 1000 };
const T = 1_000_000;

function run(name: AlgorithmName, times: number[]) {
  const limiter = createMemoryLimiter(name, rule);
  let accepted = 0;
  let maxDelay = 0;
  const acceptedAt: number[] = [];
  for (const now of times) {
    const d = limiter('k', now);
    if (!d.allowed) continue;
    accepted++;
    maxDelay = Math.max(maxDelay, d.delayMs);
    acceptedAt.push(now + d.delayMs);
  }
  // The most requests reaching the upstream inside any one window.
  let peak = 0;
  for (let i = 0, j = 0; i < acceptedAt.length; i++) {
    while ((acceptedAt[i] ?? 0) - (acceptedAt[j] ?? 0) >= rule.windowMs) j++;
    peak = Math.max(peak, i - j + 1);
  }
  return { sent: times.length, accepted, peak, maxDelay };
}

const scenarios: Record<string, number[]> = {
  'burst of 300 at once': Array.from({ length: 300 }, () => T),
  'burst either side of a boundary': [
    ...Array.from({ length: 100 }, () => T + 999),
    ...Array.from({ length: 100 }, () => T + 1000),
  ],
  'steady 200/s for 10 s': Array.from({ length: 2000 }, (_, i) => T + i * 5),
};

for (const [title, times] of Object.entries(scenarios)) {
  console.log(`\n${title} (limit 100 per second)`);
  console.table(Object.fromEntries(algorithmNames.map((name) => [name, run(name, times)])));
}

console.log('\nCost per decision, one busy key, limit 1000 per second, in memory');
for (const name of algorithmNames) {
  const limiter = createMemoryLimiter(name, { limit: 1000, windowMs: 1000 });
  const n = 100_000;
  const began = performance.now();
  for (let i = 0; i < n; i++) limiter('k', T + i);
  const micros = ((performance.now() - began) * 1000) / n;
  console.log(`${name.padEnd(16)} ${micros.toFixed(2)} µs`);
}
