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
