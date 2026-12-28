import type { ErrorBody } from '@gateflow/shared';

export type ApiResult =
  { ok: true; data: unknown } | { ok: false; message: string; fields: Record<string, string> };

/** Calls the management API from the browser through the same-origin proxy. */
export async function send(
  method: 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<ApiResult> {
  const failure = (message: string, fields: Record<string, string> = {}): ApiResult => ({
    ok: false,
    message,
    fields,
  });
  try {
    const res = await fetch(`/api${path}`, {
      method,
      ...(body === undefined
        ? {}
        : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
    if (res.ok) return { ok: true, data: res.status === 204 ? undefined : await res.json() };

    const { error } = (await res.json()) as ErrorBody;
    const details = Array.isArray(error.details)
      ? (error.details as { field: string; message: string }[])
      : [];
    return failure(error.message, Object.fromEntries(details.map((d) => [d.field, d.message])));
  } catch {
    // Network failure, or a proxy error page that is not JSON.
    return failure('Could not reach the server. Please try again.');
  }
}
