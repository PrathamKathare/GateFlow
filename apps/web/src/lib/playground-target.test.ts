import { describe, expect, it } from 'vitest';
import { playgroundTarget } from './playground-target';

const gateway = 'http://localhost:8088';

describe('playgroundTarget', () => {
  it('stays under the chosen API', () => {
    expect(playgroundTarget(gateway, 'shop-1', '/products?page=2')?.href).toBe(
      'http://localhost:8088/shop-1/products?page=2',
    );
  });

  it.each([
    'products',
    '/../other/x',
    '/%2e%2e/other/x',
    '/..\\other',
    'http://169.254.169.254/',
    `/${'a'.repeat(500)}`,
  ])('refuses %s', (path) => {
    expect(playgroundTarget(gateway, 'shop-1', path)).toBeNull();
  });

  it('keeps a protocol-relative path on the gateway', () => {
    expect(playgroundTarget(gateway, 'shop-1', '//evil.example/x')?.origin).toBe(gateway);
  });
});
