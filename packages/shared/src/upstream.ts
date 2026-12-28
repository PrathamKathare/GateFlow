import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { AppError } from './errors.js';

// IPv4: refuse every range that is not ordinary public unicast.
const blocked4 = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // link-local, including cloud metadata at 169.254.169.254
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blocked4.addSubnet(network, prefix, 'ipv4');
}

// IPv6: allow only global unicast, minus the tunnelling and documentation blocks inside it.
const global6 = new BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
const blocked6 = new BlockList();
blocked6.addSubnet('2001::', 23, 'ipv6');
blocked6.addSubnet('2001:db8::', 32, 'ipv6');
blocked6.addSubnet('2002::', 16, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked4.check(address, 'ipv4');
  if (family === 6) return global6.check(address, 'ipv6') && !blocked6.check(address, 'ipv6');
  return false;
}

export type Resolve = (hostname: string) => Promise<string[]>;

const resolveAll: Resolve = async (hostname) =>
  (await lookup(hostname, { all: true })).map((entry) => entry.address);

export interface UpstreamOptions {
  /** Exact host:port values exempt from the address checks. For local development. */
  allowHosts?: readonly string[];
  resolve?: Resolve;
}

const refuse = (message: string): AppError => new AppError(400, 'UNSAFE_UPSTREAM', message);

/**
 * Checks a user-supplied upstream when it is saved and returns it normalised.
 * This alone does not stop DNS rebinding: a name can later resolve elsewhere, so
 * the gateway must check the address again when it connects.
 */
export async function validateUpstreamUrl(
  input: string,
  { allowHosts = [], resolve = resolveAll }: UpstreamOptions = {},
): Promise<string> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw refuse('Enter a full URL, such as https://api.example.com.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw refuse('Only http and https upstreams are supported.');
  }
  if (url.username || url.password) throw refuse('Do not put credentials in the URL.');
  if (url.search || url.hash) throw refuse('Remove the query string and fragment.');

  const normalised = url.href.replace(/\/+$/, '');
  if (allowHosts.includes(url.host)) return normalised;

  // URL parsing has already turned forms like http://2130706433 into dotted notation.
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  let addresses = [host];
  if (isIP(host) === 0) {
    if (!host.includes('.') || /\.(localhost|local|internal)$/.test(host)) {
      throw refuse('Internal hostnames are not allowed.');
    }
    addresses = await resolve(host).catch(() => []);
    if (addresses.length === 0) throw refuse('That hostname does not resolve.');
  }
  if (!addresses.every(isPublicAddress)) {
    throw refuse('Upstreams on private or internal networks are not allowed.');
  }
  return normalised;
}
