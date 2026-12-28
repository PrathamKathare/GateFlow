import { z } from 'zod';

const name = z.string().trim().min(1, 'Enter a name.').max(60);
const upstreamUrl = z.string().trim().min(1, 'Enter a URL.').max(2000);
const timeoutMs = z.number().int().min(100).max(30_000);

export const idSchema = z.uuid();
export const projectSchema = z.strictObject({ name });
export const createApiSchema = z.strictObject({
  name,
  upstreamUrl,
  timeoutMs: timeoutMs.default(10_000),
});
export const updateApiSchema = z
  .strictObject({
    name,
    upstreamUrl,
    timeoutMs,
    enabled: z.boolean(),
    failOpen: z.boolean(),
    requireKey: z.boolean(),
  })
  .partial();
export const keySchema = z.strictObject({ name });
export const rotateSchema = z.strictObject({
  graceHours: z.number().int().min(0).max(168).default(24),
});
