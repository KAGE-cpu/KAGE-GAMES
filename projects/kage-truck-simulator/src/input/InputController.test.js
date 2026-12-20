import { describe, expect, it } from 'vitest';
import { InputController } from './InputController.js';

function createInputState({ keys = [], touch = {}, lookDelta = { x: 0, y: 0 } } = {}) {
  const input = Object.create(InputController.prototype);
  input.keys = new Set(keys);
  input.touch = { left: false, right: false, throttle: false, brake: false, steerAxis: 0, ...touch };
  input.lookDelta = { ...lookDelta };
  return input;
}

describe('desktop and touch controls', () => {
  it('maps WASD to on-foot movement and consumes mouse-look deltas once', () => {
    const input = createInputState({ keys: ['KeyW', 'KeyD'], lookDelta: { x: 14, y: -6 } });
    const first = input.readControls(0, 'walking');
    expect(first.walkingForward).toBe(1);
    expect(first.walkingRight).toBe(1);
    expect(first.look).toEqual({ x: 14, y: -6 });
    expect(input.readControls(0, 'walking').look).toEqual({ x: 0, y: 0 });
  });

  it('uses touch pedals and steering buttons when held', () => {
    const input = createInputState({ touch: { throttle: true, left: true, brake: true } });
    const controls = input.readControls(0, 'driving');
    expect(controls.throttle).toBe(1);
    expect(controls.brake).toBe(1);
    expect(controls.steer).toBe(-1);
  });

  it('uses tilt only when no manual steering input is active', () => {
    const input = createInputState();
    expect(input.readControls(0.45, 'driving').steer).toBe(0.45);
    input.touch.steerAxis = -0.35;
    expect(input.readControls(0.45, 'driving').steer).toBe(-0.35);
  });
});
