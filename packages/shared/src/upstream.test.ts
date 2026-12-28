import { describe, expect, it } from 'vitest';
import { validateUpstreamUrl } from './upstream.js';

const publicDns = () => Promise.resolve(['93.184.215.14']);
const check = (url: string) => validateUpstreamUrl(url, { resolve: publicDns });

describe('validateUpstreamUrl', () => {
  it.each([
    ['https://api.example.com/', 'https://api.example.com'],
    ['http://api.example.com:8080/v1/', 'http://api.example.com:8080/v1'],
    ['https://[2606:4700::1111]', 'https://[2606:4700::1111]'],
  ])('accepts %s', async (input, expected) => {
    await expect(check(input)).resolves.toBe(expected);
  });

  it.each([
    'not a url',
    'file:///etc/passwd',
    'ftp://api.example.com',
    'https://user:pass@api.example.com',
    'https://api.example.com?x=1',
    'http://localhost:5432',
    'http://localhost./',
    'http://redis:6379',
    'http://db.internal',
    'http://127.0.0.1',
    'http://127.1',
    'http://2130706433',
    'http://0x7f.0.0.1',
    'http://0.0.0.0',
    'http://10.1.2.3',
    'http://172.31.0.1',
    'http://192.168.1.1',
    'http://169.254.169.254/latest/meta-data',
    'http://[::1]',
    'http://[::ffff:127.0.0.1]',
    'http://[fd00::1]',
    'http://[fe80::1]',
    'http://[64:ff9b::a00:1]',
  ])('refuses %s', async (input) => {
    await expect(check(input)).rejects.toMatchObject({ code: 'UNSAFE_UPSTREAM' });
  });

  it('refuses a public name if any of its addresses is private', async () => {
    const resolve = () => Promise.resolve(['93.184.215.14', '10.0.0.1']);
    await expect(validateUpstreamUrl('https://sneaky.example.com', { resolve })).rejects.toThrow(
      'private or internal',
    );
  });

  it('allows only the exact host and port that were allow-listed', async () => {
    const options = { allowHosts: ['localhost:8001'] };
    await expect(validateUpstreamUrl('http://localhost:8001', options)).resolves.toBeTruthy();
    await expect(validateUpstreamUrl('http://localhost:5434', options)).rejects.toThrow();
  });
});
