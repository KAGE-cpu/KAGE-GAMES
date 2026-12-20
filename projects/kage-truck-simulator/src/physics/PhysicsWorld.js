import RAPIER from '@dimforge/rapier3d/rapier.js';
import { FIXED_STEP } from './constants.js';

export { FIXED_STEP };

export function createPhysicsWorld() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = FIXED_STEP;
  world.integrationParameters.numSolverIterations = 6;
  return { R: RAPIER, world };
}
