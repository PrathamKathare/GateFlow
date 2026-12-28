'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { send, type ApiResult } from '@/lib/api';

/** Runs a change, shows the outcome, and reloads the server-rendered data. */
export function useAction() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string }>();

  async function run(success: string, ...request: Parameters<typeof send>): Promise<ApiResult> {
    setSending(true);
    setResult(undefined);
    const response = await send(...request);
    setSending(false);
    if (response.ok) {
      setResult({ ok: true, message: success });
      startTransition(() => {
        router.refresh();
      });
    } else {
      const fields = Object.entries(response.fields).map(([field, text]) => `${field}: ${text}`);
      setResult({ ok: false, message: [response.message, ...fields].join(' ') });
    }
    return response;
  }

  return { run, pending: sending || refreshing, result };
}
