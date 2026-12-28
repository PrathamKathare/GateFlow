import { describe, expect, it } from 'vitest';
import { healthy } from './index.js';

describe('healthy', () => {
  it('reports the named service as ok', () => {
    expect(healthy('gateway')).toEqual({ service: 'gateway', status: 'ok' });
  });
});
