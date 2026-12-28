/** Upper edges, in milliseconds, of the latency buckets. One more bucket holds anything slower. */
export const LATENCY_BOUNDS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 30000];

export const emptyHistogram = (): number[] => Array<number>(LATENCY_BOUNDS.length + 1).fill(0);

export function latencyBucket(ms: number): number {
  const index = LATENCY_BOUNDS.findIndex((bound) => ms <= bound);
  return index === -1 ? LATENCY_BOUNDS.length : index;
}

/**
 * Estimates a percentile from bucket counts, assuming requests are spread evenly
 * inside a bucket. Histograms can be added together; percentiles cannot.
 */
export function percentile(histogram: readonly number[], q: number): number | null {
  const total = histogram.reduce((sum, count) => sum + count, 0);
  if (total === 0) return null;
  const rank = q * total;
  let below = 0;
  for (const [i, count] of histogram.entries()) {
    if (count > 0 && below + count >= rank) {
      const from = LATENCY_BOUNDS[i - 1] ?? 0;
      const to = LATENCY_BOUNDS[i] ?? from;
      return Math.round(from + ((to - from) * (rank - below)) / count);
    }
    below += count;
  }
  return LATENCY_BOUNDS.at(-1) ?? null;
}
