/**
 * The only address the playground may call: the chosen API on our own gateway.
 * Returns null for any path that would resolve to somewhere else.
 */
export function playgroundTarget(gatewayUrl: string, slug: string, path: string): URL | null {
  if (!path.startsWith('/') || path.length > 500) return null;
  const root = new URL(gatewayUrl);
  const target = new URL(`/${slug}${path}`, root);
  // The URL parser resolves "..", so check where the request would really go.
  const inside = target.origin === root.origin && target.pathname.startsWith(`/${slug}/`);
  return inside ? target : null;
}
