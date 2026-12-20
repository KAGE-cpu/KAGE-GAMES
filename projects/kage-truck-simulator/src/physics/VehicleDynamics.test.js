import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { addFixedBox } from './Colliders.js';
import { FIXED_STEP } from './constants.js';
import { PlayerController } from './PlayerController.js';
import { VehicleDynamics } from './VehicleDynamics.js';

let physics;
let vehicle;
let player;

async function advance(steps, controls) {
  for (let i = 0; i < steps; i += 1) {
    vehicle.setControls(controls);
    vehicle.prepareStep(FIXED_STEP);
    physics.world.step();
  }
}

beforeAll(async () => {
  await RAPIER.init();
});

beforeEach(async () => {
  physics = { R: RAPIER, world: new RAPIER.World({ x: 0, y: -9.81, z: 0 }) };
  physics.world.timestep = FIXED_STEP;
  physics.world.integrationParameters.numSolverIterations = 6;
  addFixedBox(physics.world, physics.R, {
    center: { x: 0, y: -0.3, z: 0 },
    halfExtents: { x: 100, y: 0.3, z: 18 },
    friction: 0.95,
  });
  vehicle = new VehicleDynamics(physics.world, physics.R);
  await advance(90, { brake: 0.18 });
});

afterEach(() => {
  player?.dispose();
  vehicle?.dispose();
  physics?.world.free();
  player = undefined;
  vehicle = undefined;
  physics = undefined;
});

describe('Rapier six-wheel vehicle dynamics', () => {
  it('uses local +X as forward and accelerates, brakes and reverses in the expected directions', async () => {
    expect(vehicle.vehicle.indexUpAxis).toBe(1);
    expect(vehicle.vehicle.indexForwardAxis).toBe(0);
    vehicle.setEngineOn(true);
    vehicle.setGear('D');
    await advance(150, { throttle: 1 });
    const forward = vehicle.telemetry();
    expect(forward.position.x).toBeGreaterThan(1);
    expect(forward.speedKmh).toBeGreaterThan(3);
    expect(forward.rpm).toBeGreaterThan(700);

    await advance(120, { brake: 1 });
    expect(vehicle.telemetry().speedKmh).toBeLessThan(2);

    vehicle.setGear('R');
    await advance(120, { throttle: 1 });
    expect(vehicle.telemetry().signedSpeedKmh).toBeLessThan(-2);
  });

  it('smooths steering input and caps invalid gear values', () => {
    vehicle.setEngineOn(true);
    vehicle.setGear('D');
    vehicle.setControls({ steer: 1 });
    vehicle.prepareStep(FIXED_STEP);
    physics.world.step();
    expect(vehicle.telemetry().steer).toBeGreaterThan(0);
    expect(vehicle.setGear('P')).toBe(false);
    expect(vehicle.telemetry().gear).toBe('D');
  });

  it('brakes to a stop without reversing under sustained brake input', async () => {
    vehicle.setEngineOn(true);
    vehicle.setGear('D');
    await advance(120, { throttle: 1 });
    expect(vehicle.telemetry().speedMps).toBeGreaterThan(0.5);

    await advance(120, { brake: 1 });
    expect(Math.abs(vehicle.telemetry().speedMps)).toBeLessThan(0.025);
  });

  it('lets the player walk into reach of the driver-side entry point', () => {
    player = new PlayerController(physics.world, physics.R, { x: 4.5, y: 1.05, z: -6.2 });
    player.yaw = 2.51;
    for (let i = 0; i < 120; i += 1) {
      player.step(FIXED_STEP, { walkingForward: 1, walkingRight: 0 }, physics.world);
      physics.world.step();
    }
    const position = player.body.translation();
    const distanceToDoor = Math.hypot(position.x - 0.3, position.z + 1.82);
    expect(distanceToDoor).toBeLessThan(3.65);
  });
});
