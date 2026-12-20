import * as THREE from 'three';
import { damp } from '../utils/math.js';

export class CameraRig {
  constructor(aspect = 16 / 9) {
    this.hero = new THREE.PerspectiveCamera(47, aspect, 0.1, 220);
    this.walk = new THREE.PerspectiveCamera(67, aspect, 0.06, 120);
    this.interior = new THREE.PerspectiveCamera(64, aspect, 0.05, 100);
    this.interiorHero = new THREE.PerspectiveCamera(64, aspect, 0.05, 100);
    this.chase = new THREE.PerspectiveCamera(52, aspect, 0.1, 180);
    this.hero.position.set(8.2, 5.2, -9.4);
    this.hero.lookAt(0, 2.15, 0);
    this.chase.position.set(-8, 4.2, -3.8);
    this.chase.lookAt(0, 2, 0);
    this.walkYaw = Math.PI;
    this.walkPitch = -0.03;
    this.chaseTarget = new THREE.Vector3(0, 2, 0);
    this.chasePosition = new THREE.Vector3(-8, 4.2, -3.8);
    this.scratchPosition = new THREE.Vector3();
    this.scratchForward = new THREE.Vector3();
    this.scratchRight = new THREE.Vector3();
    this.scratchTarget = new THREE.Vector3();
    this.scratchUp = new THREE.Vector3(0, 1, 0);
    this.scratchQuaternion = new THREE.Quaternion();
    this.scratchOffset = new THREE.Vector3();
    this.staticPosition = new THREE.Vector3();
    this.lookAtTarget = new THREE.Vector3();
    this.lastMode = null;
    this.lastCameraMode = null;
  }

  resize(width, height, aspects = {}) {
    const fallback = width / Math.max(1, height);
    this.hero.aspect = aspects.hero || fallback;
    this.walk.aspect = aspects.hero || fallback;
    this.interior.aspect = aspects.interior || fallback;
    this.interiorHero.aspect = aspects.hero || fallback;
    this.chase.aspect = aspects.chase || fallback;
    for (const camera of [this.hero, this.walk, this.interior, this.interiorHero, this.chase]) camera.updateProjectionMatrix();
  }

  update(dt, { player, vehicle, truck, mode, cameraMode, input }) {
    const pose = vehicle.telemetry();
    const position = pose.position;
    const rotation = pose.rotation;
    const quaternion = this.scratchQuaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    this.scratchForward.set(1, 0, 0).applyQuaternion(quaternion).normalize();
    this.scratchRight.set(0, 0, 1).applyQuaternion(quaternion).normalize();

    // A low, smooth chase point follows the same authoritative physics pose as the truck.
    this.scratchTarget.set(position.x, position.y + 1.48, position.z).addScaledVector(this.scratchForward, 0.8);
    this.scratchPosition.copy(this.scratchTarget)
      .addScaledVector(this.scratchForward, -8.6)
      .addScaledVector(this.scratchRight, -1.4)
      .addScaledVector(this.scratchUp, 3.15);
    const chasePosition = this.chase.position;
    chasePosition.x = damp(chasePosition.x, this.scratchPosition.x, 4.2, dt);
    chasePosition.y = damp(chasePosition.y, this.scratchPosition.y, 4.2, dt);
    chasePosition.z = damp(chasePosition.z, this.scratchPosition.z, 4.2, dt);
    this.chaseTarget.x = damp(this.chaseTarget.x, this.scratchTarget.x, 5.2, dt);
    this.chaseTarget.y = damp(this.chaseTarget.y, this.scratchTarget.y, 5.2, dt);
    this.chaseTarget.z = damp(this.chaseTarget.z, this.scratchTarget.z, 5.2, dt);
    this.chase.lookAt(this.chaseTarget);

    const eye = player.eyePosition(this.scratchPosition);
    this.walk.position.copy(eye);
    this.walk.rotation.order = 'YXZ';
    this.walk.rotation.set(player.pitch, player.yaw, 0);
    this.walk.updateMatrixWorld();

    if (truck.interiorCamera) {
      truck.interiorCamera.updateMatrixWorld(true);
      this.interior.position.setFromMatrixPosition(truck.interiorCamera.matrixWorld);
      this.interior.quaternion.setFromRotationMatrix(truck.interiorCamera.matrixWorld);
    } else {
      this.scratchOffset.set(0.8, 2.2, -0.5).applyQuaternion(quaternion);
      this.interior.position.copy(position).add(this.scratchOffset);
      this.interior.quaternion.copy(quaternion);
    }
    this.interiorHero.position.copy(this.interior.position);
    this.interiorHero.quaternion.copy(this.interior.quaternion);

    const isWalking = mode === 'walking' || mode === 'entering' || mode === 'exiting';
    if (isWalking && cameraMode !== 'interior') {
      this.hero.position.copy(this.walk.position);
      this.hero.quaternion.copy(this.walk.quaternion);
    } else if (cameraMode === 'interior') {
      this.hero.position.copy(this.interior.position);
      this.hero.quaternion.copy(this.interior.quaternion);
    } else if (mode === 'driving') {
      this.hero.position.copy(this.chase.position);
      this.hero.quaternion.copy(this.chase.quaternion);
    } else {
      this.staticPosition.set(position.x + 8.2, position.y + 3.65, position.z - 9.4);
      const enteringStaticExterior = this.lastMode !== mode || this.lastCameraMode === 'interior';
      if (enteringStaticExterior) {
        // Do not interpolate from a camera inside the cab through the truck body.
        this.hero.position.copy(this.staticPosition);
      } else {
        this.hero.position.x = damp(this.hero.position.x, this.staticPosition.x, 2.4, dt);
        this.hero.position.y = damp(this.hero.position.y, this.staticPosition.y, 2.4, dt);
        this.hero.position.z = damp(this.hero.position.z, this.staticPosition.z, 2.4, dt);
      }
      this.lookAtTarget.set(position.x, position.y + 0.8, position.z);
      this.hero.lookAt(this.lookAtTarget);
    }
    this.lastMode = mode;
    this.lastCameraMode = cameraMode;
  }

  activeHeroCamera(mode, cameraMode) {
    if (cameraMode === 'interior') return this.interiorHero;
    if (mode === 'walking' || mode === 'entering' || mode === 'exiting') return this.walk;
    if (mode === 'driving') return this.chase;
    return this.hero;
  }
}
