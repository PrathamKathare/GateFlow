'use server';

import { playgroundTarget } from '@/lib/playground-target';
import { loadWorkspace } from '@/lib/projects';

export interface PlaygroundResult {
  error?: string;
  statuses?: Record<string, number>;
  last?: { status: number; ms: number; headers: [string, string][]; body: string };
}

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const SHOWN_HEADERS = /^(content-type|retry-after|ratelimit-.*|x-request-id|x-gateway-instance)$/;
const MAX_SHOWN = 20_000;

/** Stops reading once there is enough to show, however large the response is. */
async function preview(res: Response): Promise<string> {
  if (!res.body) return '';
  const decoder = new TextDecoder();
  let text = '';
  for await (const chunk of res.body) {
    text += decoder.decode(chunk, { stream: true });
    if (text.length > MAX_SHOWN) return `${text.slice(0, MAX_SHOWN)}\n… (cut)`;
  }
  return text;
}

export async function sendThroughGateway(
  _previous: PlaygroundResult,
  form: FormData,
): Promise<PlaygroundResult> {
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === 'string' ? value : '';
  };
  // Read as the signed-in user: someone else's API is simply not in this list.
  const { apis } = await loadWorkspace(Promise.resolve({ project: field('project') }));
  const api = apis.find((a) => a.id === field('api'));
  if (!api) return { error: 'Choose one of your APIs.' };

  const method = field('method');
  if (!METHODS.includes(method)) return { error: 'Unsupported method.' };
  const gateway = process.env['GATEWAY_URL'] ?? 'http://localhost:8088';
  const target = playgroundTarget(gateway, api.slug, field('path'));
  if (!target) return { error: 'The path must start with / and stay inside this API.' };

  const key = field('key').trim();
  const body = field('body');
  if (body.length > 10_000) return { error: 'The body is too long.' };
  const hasBody = method !== 'GET' && body !== '';

  const call = async () => {
    const began = performance.now();
    const res = await fetch(target, {
      method,
      headers: {
        ...(key ? { 'x-api-key': key } : {}),
        ...(hasBody ? { 'content-type': 'application/json' } : {}),
      },
      ...(hasBody ? { body } : {}),
      // A redirect from the upstream must not send this server somewhere else.
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
    const text = await preview(res);
    return {
      status: res.status,
      ms: Math.round(performance.now() - began),
      headers: [...res.headers].filter(([name]) => SHOWN_HEADERS.test(name)),
      body: text,
    };
  };

  const times = field('times') === '20' ? 20 : 1;
  try {
    const results = await Promise.all(Array.from({ length: times }, call));
    const statuses: Record<string, number> = {};
    for (const { status } of results) statuses[status] = (statuses[status] ?? 0) + 1;
    const last = results.find((r) => r.status === 429) ?? results.at(-1);
    return { statuses, ...(last ? { last } : {}) };
  } catch {
    return { error: 'Could not reach the gateway. Is it running?' };
  }
}
