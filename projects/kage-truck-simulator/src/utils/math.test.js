import { describe, expect, it } from 'vitest';
import { applyDeadZone, clamp, damp, formatSpeed, smoothstep } from './math.js';

describe('simulation math helpers', () => {
  it('clamps inputs and converts speed to an absolute km/h display', () => {
    expect(clamp(-2, -1, 1)).toBe(-1);
    expect(clamp(0.4, -1, 1)).toBe(0.4);
    expect(formatSpeed(-10)).toBe(36);
  });

  it('damps toward a target without overshooting and handles zero elapsed time', () => {
    expect(damp(0, 1, 8, 0)).toBe(0);
    const result = damp(0, 1, 8, 1 / 60);
    expect(result).toBeGreaterThan(0);
    expect(result).toBeLessThan(1);
  });

  it('keeps small sensor noise inside the steering dead zone', () => {
    expect(applyDeadZone(0.05, 0.08)).toBe(0);
    expect(applyDeadZone(-1, 0.08)).toBe(-1);
    expect(applyDeadZone(0.54, 0.08)).toBeCloseTo(0.5);
  });

  it('smoothsteps monotonically between its edges', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(smoothstep(0, 1, 2)).toBe(1);
  });
});
