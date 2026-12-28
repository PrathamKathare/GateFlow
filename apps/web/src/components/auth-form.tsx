'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type SyntheticEvent } from 'react';
import { Brand } from '@/components/site';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { postJson, type ApiResult } from '@/lib/api';

const copy = {
  login: { title: 'Sign in', action: 'Sign in', other: '/signup', prompt: 'Create an account' },
  signup: {
    title: 'Create your account',
    action: 'Create account',
    other: '/login',
    prompt: 'I already have an account',
  },
};

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Extract<ApiResult, { ok: false }>>();
  const text = copy[mode];

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFailure(undefined);
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const result = await postJson(`/auth/${mode}`, data);
    if (result.ok) {
      router.replace('/dashboard');
      router.refresh();
      return;
    }
    setFailure(result);
    setPending(false);
  }

  const fields = [
    { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
    {
      name: 'password',
      label: 'Password',
      type: 'password',
      autoComplete: mode === 'login' ? 'current-password' : 'new-password',
    },
  ];

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-5">
      <Brand />
      <div className="card w-full max-w-sm">
        <h1 className="text-2xl font-bold">{text.title}</h1>
        {/* method="post" keeps the password out of the URL if JavaScript has not loaded. */}
        <form method="post" onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
          {fields.map((field) => {
            const error = failure?.fields[field.name];
            return (
              <label key={field.name} className="block text-sm text-muted">
                {field.label}
                <Input
                  className="mt-1.5"
                  name={field.name}
                  type={field.type}
                  autoComplete={field.autoComplete}
                  required
                  minLength={mode === 'signup' && field.name === 'password' ? 12 : undefined}
                  maxLength={field.name === 'password' ? 128 : 254}
                  aria-invalid={error ? true : undefined}
                />
                {error && <span className="mt-1 block text-red-300">{error}</span>}
              </label>
            );
          })}
          {mode === 'signup' && <p className="text-xs text-muted-2">Use at least 12 characters.</p>}
          <p role="alert" className="text-sm text-red-300 empty:hidden">
            {failure?.message}
          </p>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? 'Please wait…' : text.action}
          </Button>
        </form>
        <Link href={text.other} className="mt-5 block text-center text-sm text-accent">
          {text.prompt}
        </Link>
      </div>
    </main>
  );
}
