import type { Redis } from 'ioredis';
import { algorithmNames, assertValidRule, type AlgorithmName } from './index.js';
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

// Idle keys remove themselves once their allowance is fully restored.
const scripts: Record<AlgorithmName, string> = {
  fixed_window: `
local saved = redis.call('HMGET', key, 'start', 'count')
local lastStart, count = tonumber(saved[1]), tonumber(saved[2])
local time = math.max(now, lastStart or 0)
local start = time - (time % window)
local used = 0
if lastStart == start then used = count end
local allowed = used < limit
if allowed then used = used + 1 end
local reset = start + window - time
redis.call('HSET', key, 'start', start, 'count', used)
redis.call('PEXPIRE', key, reset)
return { allowed and 1 or 0, limit - used, allowed and 0 or reset, reset, 0 }
`,

  sliding_log: `
local newest = redis.call('ZRANGE', key, -1, -1, 'WITHSCORES')
local time = math.max(now, tonumber(newest[2]) or 0)
redis.call('ZREMRANGEBYSCORE', key, '-inf', time - window)
local size = redis.call('ZCARD', key)
local allowed = size < limit
if allowed then
  -- The size makes members unique when several arrive in one millisecond.
  redis.call('ZADD', key, time, string.format('%d-%d', time, size))
  size = size + 1
end
local retry = 0
if not allowed then
  local blocking = redis.call('ZRANGE', key, size - limit, size - limit, 'WITHSCORES')
  retry = tonumber(blocking[2]) + window - time
end
local last = redis.call('ZRANGE', key, -1, -1, 'WITHSCORES')
local reset = tonumber(last[2]) + window - time
redis.call('PEXPIRE', key, reset)
return { allowed and 1 or 0, math.max(0, limit - size), retry, reset, 0 }
`,

  sliding_counter: `
local saved = redis.call('HMGET', key, 'start', 'current', 'previous')
local lastStart = tonumber(saved[1])
local time = math.max(now, lastStart or 0)
local start = time - (time % window)
local elapsed = time - start
local current, previous = 0, 0
if lastStart == start then
  current, previous = tonumber(saved[2]), tonumber(saved[3])
elseif lastStart == start - window then
  previous = tonumber(saved[2])
end
local weighted = previous * (window - elapsed) + current * window
local allowed = weighted + window <= limit * window
if allowed then current = current + 1 end
local function admitsAt(prev, used)
  return window - math.floor(((limit - 1 - used) * window) / prev)
end
local retry = 0
if not allowed then
  if current < limit then
    retry = admitsAt(previous, current) - elapsed
  else
    retry = window - elapsed + admitsAt(current, 0)
  end
end
local after = previous * (window - elapsed) + current * window
local reset = window - elapsed
if current > 0 then reset = reset + window end
redis.call('HSET', key, 'start', start, 'current', current, 'previous', previous)
redis.call('PEXPIRE', key, 2 * window - elapsed)
return { allowed and 1 or 0, math.max(0, math.floor((limit * window - after) / window)), retry, reset, 0 }
`,

  token_bucket: `
local saved = redis.call('HMGET', key, 'units', 'at')
local units, at = tonumber(saved[1]), tonumber(saved[2])
local capacity = burst * window
local time = math.max(now, at or 0)
if units then
  units = math.min(capacity, units + (time - at) * limit)
else
  units = capacity
end
local allowed = units >= window
if allowed then units = units - window end
local retry = 0
if not allowed then retry = math.ceil((window - units) / limit) end
local reset = math.ceil((capacity - units) / limit)
redis.call('HSET', key, 'units', units, 'at', time)
redis.call('PEXPIRE', key, math.max(1, reset))
return { allowed and 1 or 0, math.floor(units / window), retry, reset, 0 }
`,

  leaky_bucket: `
local saved = redis.call('HMGET', key, 'backlog', 'at')
local backlog, at = tonumber(saved[1]), tonumber(saved[2])
local time = math.max(now, at or 0)
local waiting = 0
if backlog then waiting = math.max(0, backlog - (time - at) * limit) end
local room = (burst - 1) * window
local allowed = waiting <= room
local queued = waiting
if allowed then queued = waiting + window end
local retry, delay = 0, 0
if allowed then
  delay = math.ceil(waiting / limit)
else
  retry = math.ceil((waiting - room) / limit)
end
local reset = math.ceil(queued / limit)
redis.call('HSET', key, 'backlog', queued, 'at', time)
redis.call('PEXPIRE', key, math.max(1, reset))
return { allowed and 1 or 0, math.max(0, math.floor((burst * window - queued) / window)), retry, reset, delay }
`,
};

type Command = (...args: (string | number)[]) => Promise<[number, number, number, number, number]>;

/** State shared through Redis: every gateway using it sees the same counters. */
export function createRedisLimiter(redis: Redis) {
  // defineCommand sends the script's hash and falls back to the full text once.
  for (const name of algorithmNames) {
    redis.defineCommand(`limit_${name}`, { numberOfKeys: 1, lua: PRELUDE + scripts[name] });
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
