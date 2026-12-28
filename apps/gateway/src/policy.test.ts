import { describe, expect, it } from 'vitest';
import { matchingPath, selectPolicy, type PolicyRecord } from './policy.js';

const policy = (id: string, overrides: Partial<PolicyRecord> = {}): PolicyRecord => ({
  id,
  algorithm: 'token_bucket',
  limit: 100,
  windowMs: 1000,
  burst: null,
  method: null,
  pathPrefix: null,
  keyId: null,
  ...overrides,
});

const all = [
  policy('general'),
  policy('orders', { pathPrefix: '/orders' }),
  policy('order-writes', { pathPrefix: '/orders', method: 'POST' }),
  policy('order-items', { pathPrefix: '/orders/items' }),
  policy('partner', { keyId: 'k1' }),
];

const pick = (method: string, raw: string, keyId?: string) =>
  selectPolicy(all, { method, path: matchingPath(raw), keyId })?.id;

describe('selectPolicy', () => {
  it.each([
    ['GET', '/products', undefined, 'general'],
    ['GET', '/orders', undefined, 'orders'],
    ['GET', '/orders/7', undefined, 'orders'],
    ['GET', '/ORDERS/7', undefined, 'orders'],
    ['GET', '/orders-archive', undefined, 'general'],
    ['POST', '/orders', undefined, 'order-writes'],
    ['POST', '/orders/items/1', undefined, 'order-items'],
    ['POST', '/orders', 'k1', 'partner'],
    ['GET', '', undefined, 'general'],
  ])('%s %s (key %s) uses %s', (method, path, keyId, expected) => {
    expect(pick(method, path, keyId)).toBe(expected);
  });

  it.each(['/%6Frders', '//orders', '/orders%2F7'])('is not fooled by %s', (path) => {
    expect(pick('POST', path)).toBe('order-writes');
  });

  it('prefers the stricter of two equally specific policies', () => {
    const tied = [policy('loose'), policy('strict', { limit: 1 })];
    expect(selectPolicy(tied, { method: 'GET', path: '/', keyId: undefined })?.id).toBe('strict');
  });

  it('matches nothing when no policy applies', () => {
    const only = [policy('writes', { method: 'POST' })];
    expect(selectPolicy(only, { method: 'GET', path: '/', keyId: undefined })).toBeUndefined();
  });
});
