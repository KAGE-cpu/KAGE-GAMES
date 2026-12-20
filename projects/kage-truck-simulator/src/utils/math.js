export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const lerp = (from, to, amount) => from + (to - from) * amount;

export function damp(current, target, sharpness, deltaSeconds) {
  const blend = 1 - Math.exp(-Math.max(0, sharpness) * Math.max(0, deltaSeconds));
  return lerp(current, target, blend);
}

export function smoothstep(edge0, edge1, value) {
  const t = clamp((value - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function applyDeadZone(value, deadZone = 0.06) {
  const magnitude = Math.abs(value);
  if (magnitude <= deadZone) return 0;
  return Math.sign(value) * clamp((magnitude - deadZone) / (1 - deadZone), 0, 1);
}

export function formatSpeed(speedMps) {
  return Math.round(Math.abs(speedMps) * 3.6);
}
