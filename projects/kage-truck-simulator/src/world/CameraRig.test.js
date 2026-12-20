import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CameraRig } from './CameraRig.js';

function createCabinRig() {
  const rig = new CameraRig();
  const pose = {
    position: { x: 0, y: 1.55, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };
  const interior = new THREE.Group();
  const interiorCamera = new THREE.PerspectiveCamera(64, 16 / 9, 0.05, 100);
  interiorCamera.position.set(-0.25, 1.45, -0.58);
  interiorCamera.rotation.order = 'YXZ';
  interiorCamera.rotation.set(-0.055, -Math.PI / 2, 0);
  interior.add(interiorCamera);
  const player = { eyePosition: (target) => target.set(4.5, 1.69, -6.2) };
  const vehicle = { telemetry: () => pose };
  const truck = { interiorCamera };
  const input = { look: { x: 0, y: 0 } };
  const update = (cameraMode) => rig.update(1 / 60, {
    player,
    vehicle,
    truck,
    mode: 'cabin',
    cameraMode,
    input,
  });
  return { rig, pose, update };
}

describe('CameraRig', () => {
  it('snaps from the in-cab view to a clear exterior framing', () => {
    const { rig, update } = createCabinRig();
    update('interior');
    expect(rig.hero.position.distanceTo(rig.interior.position)).toBeLessThan(0.001);

    update('exterior');

    expect(rig.hero.position.distanceTo(new THREE.Vector3(8.2, 5.2, -9.4))).toBeLessThan(0.001);
    expect(rig.hero.position.distanceTo(rig.interior.position)).toBeGreaterThan(10);
  });
});
