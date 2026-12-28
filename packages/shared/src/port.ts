/**
 * Turns an environment variable into a TCP port.
 * A missing variable uses the fallback; a present but invalid one is a startup error.
 */
export function parsePort(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;

  // Check the whole string first: parseInt("4000abc") is 4000 and Number("") is 0.
  const port = /^\d+$/.test(value) ? Number(value) : Number.NaN;

  if (!(port >= 1 && port <= 65535)) {
    throw new Error(`Invalid port: ${JSON.stringify(value)} (expected an integer from 1 to 65535)`);
  }
  return port;
}
