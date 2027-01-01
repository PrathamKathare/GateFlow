// The order and status codes of apps/gateway/src/app.ts and forward.ts.
export const STAGES = [
  { name: 'API key', note: 'HMAC of the x-api-key header, looked up by hash' },
  {
    name: 'Route policy',
    note: 'Picks the limit for this method, path and key. It never refuses.',
  },
  { name: 'Rate limit', note: 'Lua script in Redis' },
  { name: 'Address check', note: 'SSRF guard, run as the connection is opened' },
  { name: 'Upstream', note: 'The request is streamed to your API' },
  {
    name: 'Recorded',
    note: 'Statistics for every request, refused ones too; a trace when tracing is on',
  },
];

export type CaseId = 'valid' | 'bad_key' | 'internal' | 'over_limit';

export const CASES: Record<
  CaseId,
  { label: string; request: string; stop: number | null; status: string; explain: string }
> = {
  valid: {
    label: 'Valid request',
    request: 'GET /shop/products',
    stop: null,
    status: '200',
    explain: 'Every check passes and the upstream’s answer comes back.',
  },
  bad_key: {
    label: 'Bad key',
    request: 'GET /shop/products  (wrong x-api-key)',
    stop: 0,
    status: '401 INVALID_API_KEY',
    explain: 'One answer for unknown, revoked and expired keys, so nothing is given away.',
  },
  internal: {
    label: 'Blocked internal URL',
    request: 'upstream name now resolves to 169.254.169.254',
    stop: 3,
    status: '502 UPSTREAM_UNAVAILABLE',
    explain:
      'Registering a private address is already refused with 400. This check catches a name that changed afterwards.',
  },
  over_limit: {
    label: 'Over limit',
    request: 'GET /shop/products  (request 101 of 100)',
    stop: 2,
    status: '429 RATE_LIMITED',
    explain: 'The response says how long to wait in retry-after.',
  },
};

export type StageState = 'passed' | 'stopped' | 'skipped';

export function stageStates(id: CaseId): StageState[] {
  const { stop } = CASES[id];
  return STAGES.map((_, i) => {
    // The last stage records the outcome, whatever it was.
    if (stop === null || i < stop || i === STAGES.length - 1) return 'passed';
    return i === stop ? 'stopped' : 'skipped';
  });
}
