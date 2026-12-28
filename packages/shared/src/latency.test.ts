import { describe, expect, it } from 'vitest';
import { emptyHistogram, latencyBucket, percentile } from './latency.js';

const histogramOf = (values: number[]) => {
  const histogram = emptyHistogram();
  for (const value of values) {
    const i = latencyBucket(value);
    histogram[i] = (histogram[i] ?? 0) + 1;
  }
  return histogram;
};

describe('latency histogram', () => {
  it('puts a value on an edge in the lower bucket', () => {
    expect([latencyBucket(0), latencyBucket(5), latencyBucket(5.1)]).toEqual([0, 0, 1]);
  });

  it('estimates within the right bucket', () => {
    const histogram = histogramOf([...Array<number>(94).fill(20), ...Array<number>(6).fill(800)]);
    expect(percentile(histogram, 0.5)).toBeGreaterThan(10);
    expect(percentile(histogram, 0.5)).toBeLessThanOrEqual(25);
    expect(percentile(histogram, 0.95)).toBeGreaterThan(500);
    expect(percentile(histogram, 0.95)).toBeLessThanOrEqual(1000);
  });

  it('has no percentile without data, and caps the overflow bucket', () => {
    expect(percentile(emptyHistogram(), 0.95)).toBeNull();
    expect(percentile(histogramOf([60_000]), 0.99)).toBe(30000);
  });
});
