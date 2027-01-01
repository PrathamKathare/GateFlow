/** The deciding part of a script: everything before its bookkeeping and return value. */
export function luaExcerpt(script: string): string {
  const lines = script.trim().split('\n');
  const end = lines.findIndex((line) =>
    /^(local retry|local function admitsAt|redis\.call\('HSET')/.test(line),
  );
  return lines.slice(0, end === -1 ? lines.length : end).join('\n');
}
