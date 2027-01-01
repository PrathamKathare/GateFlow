/*
 * One looping track per lane. Every loop leaves through the gate (u = 0, x = 0, close to
 * the axis), swings out around the outside and comes back in. The same formula is written
 * in GLSL below, so request particles sit exactly on the filaments.
 */
export const LANES = 9;

export function trackPoint(u: number, lane: number): [number, number, number] {
  const turn = u * Math.PI * 2;
  const x = 2.3 * Math.sin(turn);
  const radius = 0.1 + (lane % 3) * 0.13 + (1.05 * (1 - Math.cos(turn))) / 2;
  const angle = (lane / LANES) * Math.PI * 2 + 0.6 * Math.sin(turn);
  return [x, radius * Math.cos(angle), radius * Math.sin(angle)];
}

export const TRACK_GLSL = `
vec3 track(float u, float lane) {
  float turn = u * 6.2831853;
  float radius = 0.1 + mod(lane, 3.0) * 0.13 + 1.05 * (1.0 - cos(turn)) / 2.0;
  float angle = lane / ${String(LANES)}.0 * 6.2831853 + 0.6 * sin(turn);
  return vec3(2.3 * sin(turn), radius * cos(angle), radius * sin(angle));
}`;
