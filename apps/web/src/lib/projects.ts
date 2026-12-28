import { serverGet } from './session';

export interface Project {
  id: string;
  name: string;
}

export interface Api {
  id: string;
  name: string;
  slug: string;
  upstreamUrl: string;
  enabled: boolean;
  timeoutMs: number;
  failOpen: boolean;
  requireKey: boolean;
}

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  replacedById: string | null;
  lastUsedAt: string | null;
}

export interface Policy {
  id: string;
  name: string;
  algorithm: 'fixed_window' | 'sliding_log' | 'sliding_counter' | 'token_bucket' | 'leaky_bucket';
  limit: number;
  windowMs: number;
  burst: number | null;
  method: string | null;
  pathPrefix: string | null;
  keyId: string | null;
  enabled: boolean;
}

export async function loadKeys(projectId: string) {
  const { keys } = await serverGet<{ keys: ApiKey[] }>(`/projects/${projectId}/keys`);
  return { keys, now: Date.now() };
}

export async function loadPolicies(projectId: string, apiId: string) {
  const path = `/projects/${projectId}/apis/${apiId}/policies`;
  return (await serverGet<{ policies: Policy[] }>(path)).policies;
}

/** The project chosen in the URL, or the first one. Unknown IDs fall back safely. */
export async function loadWorkspace(searchParams: Promise<{ project?: string }>) {
  const { projects } = await serverGet<{ projects: Project[] }>('/projects');
  const wanted = (await searchParams).project;
  const project = projects.find((p) => p.id === wanted) ?? projects[0];
  const apis = project
    ? (await serverGet<{ apis: Api[] }>(`/projects/${project.id}/apis`)).apis
    : [];
  return { projects, project, apis };
}

interface Outcomes {
  ok: number;
  limited: number;
  clientError: number;
  serverError: number;
}

export interface Analytics {
  range: '1h' | '24h' | '7d';
  bucketSeconds: number;
  totals: Outcomes & {
    total: number;
    errorRate: number | null;
    peakPerSecond: number;
    averageMs: number | null;
    p95Ms: number | null;
    p99Ms: number | null;
  };
  series: (Outcomes & { time: string; p95Ms: number | null })[];
  routes: {
    api: string;
    route: string;
    requests: number;
    limited: number;
    errors: number;
    averageMs: number | null;
  }[];
}

export function loadAnalytics(projectId: string, range: string, apiId: string) {
  const query = new URLSearchParams({ range, ...(apiId ? { apiId } : {}) });
  return serverGet<Analytics>(`/projects/${projectId}/analytics?${query.toString()}`);
}
