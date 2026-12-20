import { damp } from '../utils/math.js';

export class PlayerController {
  constructor(world, R, start = { x: 0.9, y: 1.05, z: -4.8 }) {
    this.world = world;
    this.R = R;
    this.body = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(start.x, start.y, start.z),
    );
    this.collider = world.createCollider(R.ColliderDesc.capsule(0.69, 0.3).setFriction(0), this.body);
    this.character = world.createCharacterController(0.06);
    this.character.setUp({ x: 0, y: 1, z: 0 });
    this.character.setSlideEnabled(true);
    this.character.setMaxSlopeClimbAngle(Math.PI / 4);
    this.character.setMinSlopeSlideAngle(Math.PI / 3);
    this.eyeHeight = 0.64;
    this.yaw = Math.PI;
    this.pitch = -0.03;
    this.walkSpeed = 3.2;
    this.active = true;
  }

  step(deltaSeconds, movementInput, physicsWorld) {
    if (!this.active) return;
    const position = this.body.translation();
    const forward = { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    const right = { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
    let moveX = forward.x * movementInput.walkingForward + right.x * movementInput.walkingRight;
    let moveZ = forward.z * movementInput.walkingForward + right.z * movementInput.walkingRight;
    const magnitude = Math.hypot(moveX, moveZ);
    if (magnitude > 1) {
      moveX /= magnitude;
      moveZ /= magnitude;
    }
    const desiredMovement = {
      x: moveX * this.walkSpeed * deltaSeconds,
      y: 0,
      z: moveZ * this.walkSpeed * deltaSeconds,
    };
    this.character.computeColliderMovement(this.collider, desiredMovement);
    const corrected = this.character.computedMovement();
    this.body.setNextKinematicTranslation({
      x: position.x + corrected.x,
      y: position.y + corrected.y,
      z: position.z + corrected.z,
    });
  }

  teleport(position) {
    this.body.setTranslation(position, true);
    this.body.setNextKinematicTranslation(position);
  }

  setActive(active) {
    this.active = Boolean(active);
    this.collider.setEnabled(this.active);
  }

  eyePosition(target) {
    const position = this.body.translation();
    target.set(position.x, position.y + this.eyeHeight, position.z);
    return target;
  }

  distanceTo(x, y, z) {
    const position = this.body.translation();
    return Math.hypot(position.x - x, position.y - y, position.z - z);
  }

  dispose() {
    this.world.removeCharacterController(this.character);
    this.world.removeRigidBody(this.body);
  }
}
