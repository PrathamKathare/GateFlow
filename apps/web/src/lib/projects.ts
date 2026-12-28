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
