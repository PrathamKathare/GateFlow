import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-11 w-full rounded-xl border border-line-strong bg-black/25 px-4 text-ink placeholder:text-muted-2 focus-visible:outline-2 focus-visible:outline-accent aria-invalid:border-red-400',
        className,
      )}
      {...props}
    />
  );
}
