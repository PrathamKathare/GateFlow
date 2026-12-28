import { describe, expect, it } from 'vitest';
import { parsePort } from './port.js';

describe('parsePort', () => {
  it('uses the fallback when the value is missing', () => {
    expect(parsePort(undefined, 3000)).toBe(3000);
  });

  it.each([
    ['1', 1],
    ['4000', 4000],
    ['65535', 65535],
  ])('accepts %j', (input, expected) => {
    expect(parsePort(input, 3000)).toBe(expected);
  });

  it.each(['', ' ', 'abc', '40.5', '4000abc', '1e3', '0x50', '-1', '0', '65536'])(
    'rejects %j and names it in the error',
    (input) => {
      expect(() => parsePort(input, 3000)).toThrow(`Invalid port: ${JSON.stringify(input)}`);
    },
  );
});
