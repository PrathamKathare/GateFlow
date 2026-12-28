'use client';

import type { SyntheticEvent } from 'react';
import { ConfirmDelete } from '@/components/dashboard/confirm-delete';
import { Status } from '@/components/dashboard/status';
import { useAction } from '@/components/dashboard/use-action';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Project } from '@/lib/projects';

const nameFrom = (event: SyntheticEvent<HTMLFormElement>) => {
  event.preventDefault();
  return { name: new FormData(event.currentTarget).get('name') };
};

export function ProjectsManager({ projects }: { projects: Project[] }) {
  const { run, pending, result } = useAction();

  async function create(event: SyntheticEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const response = await run('Project created.', 'POST', '/projects', nameFrom(event));
    if (response.ok) form.reset();
  }

  return (
    <div className="space-y-4">
      <form method="post" onSubmit={(e) => void create(e)} className="flex gap-2">
        <Input
          name="name"
          aria-label="New project name"
          placeholder="New project name"
          required
          maxLength={60}
        />
        <Button type="submit" disabled={pending}>
          Create
        </Button>
      </form>
      <Status result={result} />
      {projects.length === 0 && (
        <p className="card text-muted">No projects yet. Create one to register your first API.</p>
      )}
      <ul className="space-y-3">
        {projects.map((project) => (
          <li key={project.id} className="card flex flex-wrap items-center gap-3 p-4!">
            <form
              method="post"
              className="flex flex-1 gap-2"
              onSubmit={(e) =>
                void run('Project renamed.', 'PATCH', `/projects/${project.id}`, nameFrom(e))
              }
            >
              <Input
                name="name"
                aria-label="Project name"
                defaultValue={project.name}
                required
                maxLength={60}
              />
              <Button type="submit" variant="outline" size="sm" disabled={pending}>
                Rename
              </Button>
            </form>
            <ConfirmDelete
              name={project.name}
              pending={pending}
              onConfirm={() => void run('Project deleted.', 'DELETE', `/projects/${project.id}`)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
