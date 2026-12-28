import { describe, expect, it } from 'vitest';
import { generateApiKey, hashApiKey, looksLikeApiKey } from './api-key.js';

describe('API keys', () => {
  it('generates distinct, well-formed keys with a short prefix', () => {
    const a = generateApiKey();
    expect(looksLikeApiKey(a.key)).toBe(true);
    expect(a.key).not.toBe(generateApiKey().key);
    expect(a.key.startsWith(a.prefix)).toBe(true);
    expect(a.prefix).toHaveLength(10);
  });

  it('hashes the same key the same way, and differently under another secret', () => {
    expect(hashApiKey('gf_x', 's1')).toBe(hashApiKey('gf_x', 's1'));
    expect(hashApiKey('gf_x', 's1')).not.toBe(hashApiKey('gf_x', 's2'));
  });

  it.each(['', 'gf_short', `sk_${'a'.repeat(43)}`, `gf_${'a'.repeat(44)}`])('rejects %j', (v) => {
    expect(looksLikeApiKey(v)).toBe(false);
  });
});
