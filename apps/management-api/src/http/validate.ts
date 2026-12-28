import { AppError } from '@gateflow/shared';
import { z } from 'zod';

/** Turns untrusted input into a typed value, or throws a 400 listing each problem. */
export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const details = result.error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
  throw new AppError(400, 'VALIDATION_FAILED', 'The request is invalid.', details);
}
