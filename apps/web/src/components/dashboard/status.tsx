import { cn } from '@/lib/utils';

export function Status({ result }: { result: { ok: boolean; message: string } | undefined }) {
  return (
    <p
      role="status"
      className={cn('text-sm empty:hidden', result?.ok ? 'text-accent' : 'text-red-300')}
    >
      {result?.message}
    </p>
  );
}
