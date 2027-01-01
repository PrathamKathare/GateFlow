import type { Redis } from 'ioredis';
import { algorithmNames, assertValidRule, type AlgorithmName } from './index.js';
import { luaScripts } from './lua.js';
import type { Decision, Rule } from './types.js';

/*
 * Each script mirrors the pure function of the same name; an integration test
 * compares them step by step. Redis runs a script without interruption, so
 * read, decide and write cannot interleave with another gateway.
 */

// ARGV: limit, windowMs, burst, now. An empty `now` means "use the Redis clock",
// so gateways with drifting clocks still agree. Tests pass a time.
const PRELUDE = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local burst = tonumber(ARGV[3])
local now = tonumber(ARGV[4])
if not now then
  local t = redis.call('TIME')
  now = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)
end
`;

type Command = (...args: (string | number)[]) => Promise<[number, number, number, number, number]>;

/** State shared through Redis: every gateway using it sees the same counters. */
export function createRedisLimiter(redis: Redis) {
  // defineCommand sends the script's hash and falls back to the full text once.
  for (const name of algorithmNames) {
    redis.defineCommand(`limit_${name}`, { numberOfKeys: 1, lua: PRELUDE + luaScripts[name] });
  }
  const commands = redis as unknown as Record<string, Command>;

  return async (name: AlgorithmName, key: string, rule: Rule, now?: number): Promise<Decision> => {
    assertValidRule(rule);
    const { limit, windowMs, burst = limit } = rule;
    const command = commands[`limit_${name}`];
    if (!command) throw new Error(`Unknown algorithm: ${name}`);
    // The rule is part of the key, so changing a limit starts from a clean state.
    const fullKey = `rl:${name}:${String(limit)}:${String(windowMs)}:${String(burst)}:${key}`;
    const [allowed, remaining, retryAfterMs, resetMs, delayMs] = await command.call(
      redis,
      fullKey,
      limit,
      windowMs,
      burst,
      now ?? '',
    );
    return { allowed: allowed === 1, remaining, retryAfterMs, resetMs, delayMs };
  };
}
