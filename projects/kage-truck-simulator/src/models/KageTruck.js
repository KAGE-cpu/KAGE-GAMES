import * as THREE from 'three';
import { createClusterTexture, createKageIdentityTexture, createNavigationTexture, drawCluster } from './BrandTextures.js';
import { WHEEL_ANCHORS } from '../physics/VehicleDynamics.js';

const makeStandard = (color, roughness = 0.5, metalness = 0.2) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

function addMesh(parent, geometry, material, position, { cast = true, receive = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position.x, position.y, position.z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

function addCylinder(parent, radiusTop, radiusBottom, height, material, position, rotation = { x: 0, y: 0, z: 0 }, segments = 18) {
  const mesh = addMesh(parent, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material, position);
  mesh.rotation.set(rotation.x, rotation.y, rotation.z);
  return mesh;
}

function createSidePanelShape() {
  const shape = new THREE.Shape();
  shape.moveTo(-1.9, 0.04);
  shape.lineTo(2.35, 0.04);
  shape.lineTo(2.52, 0.34);
  shape.lineTo(2.48, 1.68);
  shape.lineTo(2.16, 2.55);
  shape.lineTo(1.62, 3.18);
  shape.lineTo(-1.18, 3.18);
  shape.lineTo(-1.82, 2.75);
  shape.closePath();
  const window = new THREE.Path();
  window.moveTo(-0.46, 1.66);
  window.lineTo(-0.46, 2.62);
  window.lineTo(1.36, 2.82);
  window.lineTo(1.98, 2.45);
  window.lineTo(2.12, 1.66);
  window.closePath();
  shape.holes.push(window);
  return shape;
}

function addSideGlass(parent, side, material) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.37, 1.74);
  shape.lineTo(-0.37, 2.54);
  shape.lineTo(1.32, 2.73);
  shape.lineTo(1.86, 2.4);
  shape.lineTo(1.98, 1.74);
  shape.closePath();
  const pane = addMesh(parent, new THREE.ShapeGeometry(shape), material, { x: 0, y: 0, z: side * 1.145 }, { cast: false, receive: false });
  pane.material = material;
  return pane;
}

function addCab() {
  const cab = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color: 0x080b14,
    metalness: 0.58,
    roughness: 0.2,
    clearcoat: 0.96,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.25,
  });
  const innerPaint = new THREE.MeshStandardMaterial({ color: 0x101722, metalness: 0.46, roughness: 0.39, side: THREE.DoubleSide });
  const darkTrim = makeStandard(0x10151d, 0.42, 0.68);
  const silver = makeStandard(0x8492a7, 0.29, 0.88);
  const blue = new THREE.MeshStandardMaterial({ color: 0x0f43c9, metalness: 0.7, roughness: 0.24, emissive: 0x061b64, emissiveIntensity: 0.55 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x1b2c42,
    roughness: 0.1,
    metalness: 0.28,
    transparent: true,
    opacity: 0.31,
    transmission: 0.12,
    clearcoat: 0.78,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const frontGlass = new THREE.MeshPhysicalMaterial({
    color: 0x344a68,
    roughness: 0.11,
    metalness: 0.18,
    transparent: true,
    opacity: 0.22,
    transmission: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shellShape = createSidePanelShape();
  const panelGeometry = new THREE.ShapeGeometry(shellShape, 12);
  for (const side of [-1, 1]) {
    const panel = addMesh(cab, panelGeometry, paint, { x: 0, y: 0, z: side * 1.16 });
    panel.material = paint;
    panel.material.side = THREE.DoubleSide;
    addSideGlass(cab, side, glass);
    const framePoints = [
      [-0.48, 1.64], [-0.48, 2.66], [1.37, 2.88], [2.04, 2.49], [2.18, 1.62],
    ].map(([x, y]) => new THREE.Vector3(x, y, side * 1.178));
    const frameGeometry = new THREE.BufferGeometry().setFromPoints([...framePoints, framePoints[0]]);
    const frame = new THREE.Line(frameGeometry, new THREE.LineBasicMaterial({ color: 0x53677f, transparent: true, opacity: 0.82 }));
    cab.add(frame);
    const belt = addMesh(cab, new THREE.BoxGeometry(0.9, 0.055, 0.035), silver, { x: -0.28, y: 1.2, z: side * 1.185 }, { cast: false, receive: false });
    belt.material = silver;
  }

  // Roof cap and aerodynamic side fairings give the cab its tall European cab-over silhouette.
  addMesh(cab, new THREE.BoxGeometry(3.65, 0.34, 2.45), paint, { x: 0.1, y: 3.08, z: 0 });
  addMesh(cab, new THREE.BoxGeometry(3.7, 0.12, 2.58), darkTrim, { x: 0.12, y: 3.25, z: 0 });
  addMesh(cab, new THREE.BoxGeometry(3.75, 0.38, 2.34), innerPaint, { x: 0.02, y: 0.12, z: 0 });
  addMesh(cab, new THREE.BoxGeometry(0.34, 2.3, 2.2), paint, { x: -1.79, y: 1.5, z: 0 });
  addMesh(cab, new THREE.BoxGeometry(2.42, 0.28, 2.42), paint, { x: 0.98, y: 0.39, z: 0 });

  // Front screen and its deep, rubberized reveal.
  const windshield = addMesh(cab, new THREE.PlaneGeometry(2.08, 1.26), frontGlass, { x: 2.345, y: 2.12, z: 0 }, { cast: false, receive: false });
  windshield.rotation.y = -Math.PI / 2;
  windshield.rotation.z = 0.05;
  for (const side of [-1, 1]) {
    addMesh(cab, new THREE.BoxGeometry(0.16, 1.48, 0.15), paint, { x: 2.29, y: 2.12, z: side * 1.12 });
    addMesh(cab, new THREE.BoxGeometry(0.18, 1.54, 0.12), darkTrim, { x: 2.3, y: 2.12, z: side * 1.2 }, { cast: false, receive: false });
  }
  addMesh(cab, new THREE.BoxGeometry(0.17, 0.12, 2.14), paint, { x: 2.29, y: 2.83, z: 0 });
  addMesh(cab, new THREE.BoxGeometry(0.2, 0.14, 2.24), darkTrim, { x: 2.3, y: 1.43, z: 0 });
  addMesh(cab, new THREE.BoxGeometry(0.21, 0.18, 2.4), paint, { x: 2.18, y: 2.92, z: 0 });

  // Blue electric signature lines, a violet lower edge, and crisp panel seams.
  const blueEmission = new THREE.MeshStandardMaterial({ color: 0x1151ff, metalness: 0.28, roughness: 0.24, emissive: 0x124cff, emissiveIntensity: 2.2 });
  const violetEmission = new THREE.MeshStandardMaterial({ color: 0x9139ff, metalness: 0.2, roughness: 0.25, emissive: 0x8d36ff, emissiveIntensity: 1.65 });
  for (const side of [-1, 1]) {
    addMesh(cab, new THREE.BoxGeometry(2.65, 0.045, 0.06), blueEmission, { x: 0.24, y: 0.72, z: side * 1.22 }, { cast: false, receive: false });
    addMesh(cab, new THREE.BoxGeometry(2.4, 0.055, 0.055), violetEmission, { x: 0.15, y: 0.25, z: side * 1.23 }, { cast: false, receive: false });
    addMesh(cab, new THREE.BoxGeometry(0.06, 1.3, 0.05), blueEmission, { x: 2.19, y: 1.0, z: side * 1.19 }, { cast: false, receive: false });
  }

  // Bold front fascia, stacked grille vanes, KAGE badge, bumper and projector lamps.
  addMesh(cab, new THREE.BoxGeometry(0.16, 1.08, 1.8), darkTrim, { x: 2.46, y: 1.16, z: 0 });
  const grilleLine = new THREE.MeshStandardMaterial({ color: 0x657080, metalness: 0.88, roughness: 0.23 });
  for (let row = 0; row < 7; row += 1) {
    addMesh(cab, new THREE.BoxGeometry(0.045, 0.047, 1.6 - row * 0.025), grilleLine, { x: 2.56, y: 0.73 + row * 0.135, z: 0 }, { cast: false, receive: false });
  }
  addMesh(cab, new THREE.BoxGeometry(0.28, 0.42, 2.52), darkTrim, { x: 2.61, y: 0.14, z: 0 });
  addMesh(cab, new THREE.BoxGeometry(0.28, 0.17, 2.6), silver, { x: 2.62, y: 0.29, z: 0 }, { cast: false, receive: false });
  const badgeTexture = createKageIdentityTexture();
  const frontBadge = addMesh(cab, new THREE.PlaneGeometry(1.55, 0.46), new THREE.MeshBasicMaterial({ map: badgeTexture, transparent: true, toneMapped: false, side: THREE.DoubleSide }), { x: 2.63, y: 1.68, z: 0 }, { cast: false, receive: false });
  frontBadge.rotation.y = Math.PI / 2;

  const lampHousing = new THREE.MeshStandardMaterial({ color: 0x101a28, metalness: 0.58, roughness: 0.18 });
  const lampLens = new THREE.MeshStandardMaterial({ color: 0xdbeeff, emissive: 0x89c8ff, emissiveIntensity: 3.4, roughness: 0.14, metalness: 0.08 });
  const purpleLamp = new THREE.MeshStandardMaterial({ color: 0x7545ff, emissive: 0x7d40ff, emissiveIntensity: 2.1, roughness: 0.18 });
  for (const side of [-1, 1]) {
    addMesh(cab, new THREE.BoxGeometry(0.18, 0.52, 0.66), lampHousing, { x: 2.66, y: 0.47, z: side * 0.92 });
    addMesh(cab, new THREE.BoxGeometry(0.06, 0.075, 0.5), lampLens, { x: 2.765, y: 0.62, z: side * 0.92 }, { cast: false, receive: false });
    addMesh(cab, new THREE.BoxGeometry(0.06, 0.055, 0.43), purpleLamp, { x: 2.76, y: 0.27, z: side * 0.92 }, { cast: false, receive: false });
    const headlight = new THREE.PointLight(0x9ccaff, 0.9, 18, 2);
    headlight.position.set(3.02, 0.58, side * 0.92);
    cab.add(headlight);
  }

  // Side logo, shadow glyph and a small electric-blue brand slash.
  const sideBadge = addMesh(cab, new THREE.PlaneGeometry(2.05, 0.66), new THREE.MeshBasicMaterial({ map: badgeTexture, transparent: true, toneMapped: false, side: THREE.DoubleSide }), { x: 0.05, y: 2.18, z: -1.2 }, { cast: false, receive: false });
  sideBadge.rotation.y = Math.PI;
  const brandSlash = addMesh(cab, new THREE.BoxGeometry(0.96, 0.045, 0.04), blueEmission, { x: -0.06, y: 1.76, z: -1.22 }, { cast: false, receive: false });
  brandSlash.rotation.z = -0.32;
  const passengerBadge = addMesh(cab, new THREE.PlaneGeometry(2.05, 0.66), new THREE.MeshBasicMaterial({ map: badgeTexture, transparent: true, toneMapped: false, side: THREE.DoubleSide }), { x: 0.05, y: 2.18, z: 1.2 }, { cast: false, receive: false });

  // Door latch, vertical pull, step and a recessed side service panel.
  for (const side of [-1, 1]) {
    addMesh(cab, new THREE.BoxGeometry(0.31, 0.075, 0.04), silver, { x: -0.13, y: 1.24, z: side * 1.2 }, { cast: false, receive: false });
    addMesh(cab, new THREE.BoxGeometry(0.82, 0.15, 0.4), darkTrim, { x: 0.15, y: 0.2, z: side * 1.38 });
    addMesh(cab, new THREE.BoxGeometry(0.72, 0.03, 0.39), blueEmission, { x: 0.15, y: 0.29, z: side * 1.39 }, { cast: false, receive: false });
    addMesh(cab, new THREE.BoxGeometry(0.05, 0.36, 0.06), silver, { x: -0.11, y: 1.01, z: side * 1.23 }, { cast: false, receive: false });
  }

  // Functional-looking mirrors with separate reflective faces and supported arms.
  const mirrorGlass = new THREE.MeshPhysicalMaterial({ color: 0x50637a, metalness: 0.74, roughness: 0.13, clearcoat: 0.8 });
  for (const side of [-1, 1]) {
    const arm = addCylinder(cab, 0.042, 0.06, 0.78, darkTrim, { x: 2.13, y: 2.18, z: side * 1.47 }, { x: 0.25, y: 0, z: side * 0.18 }, 10);
    arm.rotation.x = Math.PI / 2;
    const mirror = addMesh(cab, new THREE.BoxGeometry(0.22, 0.54, 0.58), darkTrim, { x: 2.31, y: 2.34, z: side * 1.73 });
    mirror.rotation.x = side * 0.08;
    addMesh(cab, new THREE.BoxGeometry(0.036, 0.41, 0.46), mirrorGlass, { x: 2.436, y: 2.34, z: side * 1.73 }, { cast: false, receive: false });
    addMesh(cab, new THREE.BoxGeometry(0.035, 0.035, 0.27), blueEmission, { x: 2.455, y: 2.11, z: side * 1.73 }, { cast: false, receive: false });
  }

  return { cab, paint, blueEmission, violetEmission, badgeTexture, sideBadge, passengerBadge, frontBadge, lampLens, purpleLamp };
}

function buildWheel(steerable, anchor, side, materials) {
  const pivot = new THREE.Group();
  pivot.position.set(anchor.x, -0.98, anchor.z);
  const spin = new THREE.Group();
  pivot.add(spin);

  const rubber = new THREE.MeshPhysicalMaterial({ color: 0x090b0e, roughness: 0.77, metalness: 0.03, clearcoat: 0.04 });
  const rubberEdge = new THREE.MeshStandardMaterial({ color: 0x181c21, roughness: 0.82, metalness: 0.05 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x596372, roughness: 0.32, metalness: 0.92 });
  const rimDark = new THREE.MeshStandardMaterial({ color: 0x202a38, roughness: 0.27, metalness: 0.82 });
  const hub = new THREE.MeshStandardMaterial({ color: 0x9da8b7, roughness: 0.24, metalness: 0.94 });
  const tireRadius = 0.59;
  const tireWidth = steerable ? 0.38 : 0.31;
  const wheelCount = steerable ? 1 : 2;
  const spokeGeometry = new THREE.BoxGeometry(0.074, 0.46, 0.04);
  const lugGeometry = new THREE.CylinderGeometry(0.034, 0.034, 0.052, 8);
  const treadGeometry = new THREE.BoxGeometry(0.13, 0.12, 1);
  const instanceTransform = new THREE.Object3D();

  for (let wheel = 0; wheel < wheelCount; wheel += 1) {
    const layer = new THREE.Group();
    const outward = wheel === 0 ? side * 0.19 : -side * 0.18;
    layer.position.z = outward;
    spin.add(layer);

    const tyre = addMesh(layer, new THREE.CylinderGeometry(tireRadius, tireRadius, tireWidth, 32, 1), rubber, { x: 0, y: 0, z: 0 });
    tyre.rotation.x = Math.PI / 2;
    const shoulder = new THREE.Mesh(new THREE.TorusGeometry(tireRadius * 0.82, 0.055, 10, 36), rubberEdge);
    shoulder.position.z = side * (tireWidth * 0.5 + 0.018);
    shoulder.castShadow = true;
    layer.add(shoulder);
    const rimDisc = addMesh(layer, new THREE.CylinderGeometry(0.38, 0.38, tireWidth * 0.6, 28), rim, { x: 0, y: 0, z: side * (tireWidth * 0.17) });
    rimDisc.rotation.x = Math.PI / 2;
    const faceOffset = side * (tireWidth * 0.37 + 0.018);
    const rimFace = addMesh(layer, new THREE.CylinderGeometry(0.32, 0.32, 0.048, 32), rimDark, { x: 0, y: 0, z: faceOffset });
    rimFace.rotation.x = Math.PI / 2;
    const spokes = new THREE.InstancedMesh(spokeGeometry, hub, 10);
    spokes.castShadow = false;
    spokes.receiveShadow = true;
    for (let spoke = 0; spoke < 10; spoke += 1) {
      const angle = spoke * Math.PI * 2 / 10;
      instanceTransform.position.set(Math.sin(angle) * 0.08, Math.cos(angle) * 0.085, faceOffset + side * 0.03);
      instanceTransform.rotation.set(0, 0, -angle);
      instanceTransform.updateMatrix();
      spokes.setMatrixAt(spoke, instanceTransform.matrix);
    }
    spokes.instanceMatrix.needsUpdate = true;
    layer.add(spokes);
    const cap = addMesh(layer, new THREE.CylinderGeometry(0.105, 0.105, 0.12, 20), hub, { x: 0, y: 0, z: faceOffset + side * 0.05 }, { cast: false, receive: false });
    cap.rotation.x = Math.PI / 2;
    const lugNuts = new THREE.InstancedMesh(lugGeometry, hub, 10);
    lugNuts.castShadow = false;
    lugNuts.receiveShadow = false;
    for (let lug = 0; lug < 10; lug += 1) {
      const angle = lug * Math.PI * 2 / 10;
      instanceTransform.position.set(Math.sin(angle) * 0.235, Math.cos(angle) * 0.235, faceOffset + side * 0.034);
      instanceTransform.rotation.set(Math.PI / 2, 0, 0);
      instanceTransform.updateMatrix();
      lugNuts.setMatrixAt(lug, instanceTransform.matrix);
    }
    lugNuts.instanceMatrix.needsUpdate = true;
    layer.add(lugNuts);
    // Small raised tread blocks add tire texture that survives the close-up camera.
    const treadBlocks = new THREE.InstancedMesh(treadGeometry, rubberEdge, 24);
    treadBlocks.castShadow = true;
    treadBlocks.receiveShadow = false;
    for (let tread = 0; tread < 24; tread += 1) {
      const angle = tread * Math.PI * 2 / 24;
      instanceTransform.position.set(Math.sin(angle) * (tireRadius * 0.96), Math.cos(angle) * (tireRadius * 0.96), 0);
      instanceTransform.rotation.set(0, 0, -angle);
      instanceTransform.scale.set(1, 1, tireWidth * 0.7);
      instanceTransform.updateMatrix();
      treadBlocks.setMatrixAt(tread, instanceTransform.matrix);
    }
    instanceTransform.scale.set(1, 1, 1);
    treadBlocks.instanceMatrix.needsUpdate = true;
    layer.add(treadBlocks);
  }

  return { pivot, spin, steerable };
}

function buildInterior(parent) {
  const interior = new THREE.Group();
  interior.name = 'same-truck KAGE cabin';
  parent.add(interior);
  const softBlack = new THREE.MeshStandardMaterial({ color: 0x121820, roughness: 0.68, metalness: 0.12 });
  const dashMaterial = new THREE.MeshPhysicalMaterial({ color: 0x111722, roughness: 0.42, metalness: 0.28, clearcoat: 0.38, clearcoatRoughness: 0.42 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.88, metalness: 0.02 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x303944, roughness: 0.33, metalness: 0.84 });
  const blueAccent = new THREE.MeshStandardMaterial({ color: 0x1f65ff, emissive: 0x1150ff, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.36 });

  addMesh(interior, new THREE.BoxGeometry(3.75, 0.15, 2.28), softBlack, { x: 0.04, y: 0.22, z: 0 });
  addMesh(interior, new THREE.BoxGeometry(0.88, 0.28, 0.84), leather, { x: -0.62, y: 0.53, z: -0.64 });
  const seatBack = addMesh(interior, new THREE.BoxGeometry(0.29, 0.96, 0.83), leather, { x: -0.99, y: 1.08, z: -0.64 });
  seatBack.rotation.z = -0.1;
  addMesh(interior, new THREE.BoxGeometry(0.19, 0.2, 0.88), darkMetal, { x: -0.82, y: 0.08, z: -0.64 });
  for (const side of [-1, 1]) {
    addMesh(interior, new THREE.BoxGeometry(0.86, 0.14, 0.15), leather, { x: -0.59, y: 0.72, z: side * 0.98 });
  }

  // One broad, curved dash cowl keeps the cluster and nav display on the same console.
  addMesh(interior, new THREE.BoxGeometry(0.73, 0.48, 2.3), dashMaterial, { x: 1.42, y: 0.67, z: 0 });
  addMesh(interior, new THREE.BoxGeometry(0.48, 0.15, 2.22), softBlack, { x: 1.42, y: 0.98, z: 0 });
  addMesh(interior, new THREE.BoxGeometry(0.64, 0.08, 2.12), blueAccent, { x: 1.42, y: 0.4, z: 0 }, { cast: false, receive: false });
  addMesh(interior, new THREE.BoxGeometry(0.26, 0.3, 0.34), softBlack, { x: 1.39, y: 0.79, z: -0.55 });
  addMesh(interior, new THREE.BoxGeometry(0.26, 0.3, 0.34), softBlack, { x: 1.39, y: 0.79, z: 0.54 });

  // Digital instrument cluster with a real-time canvas display, mounted toward the driver.
  const clusterState = createClusterTexture();
  const screenHousing = addMesh(interior, new THREE.BoxGeometry(0.13, 0.48, 0.86), softBlack, { x: 1.09, y: 1.14, z: -0.61 });
  screenHousing.rotation.z = 0;
  const clusterScreen = addMesh(interior, new THREE.PlaneGeometry(0.76, 0.38), new THREE.MeshBasicMaterial({ map: clusterState.texture, toneMapped: false, side: THREE.DoubleSide }), { x: 1.016, y: 1.15, z: -0.61 }, { cast: false, receive: false });
  clusterScreen.rotation.y = -Math.PI / 2;

  const navState = createNavigationTexture();
  const navHousing = addMesh(interior, new THREE.BoxGeometry(0.16, 0.58, 0.94), softBlack, { x: 1.61, y: 1.08, z: 0.43 });
  navHousing.rotation.z = 0;
  const navScreen = addMesh(interior, new THREE.PlaneGeometry(0.86, 0.47), new THREE.MeshBasicMaterial({ map: navState, toneMapped: false, side: THREE.DoubleSide }), { x: 1.517, y: 1.09, z: 0.43 }, { cast: false, receive: false });
  navScreen.rotation.y = -Math.PI / 2;
  addMesh(interior, new THREE.BoxGeometry(0.06, 0.045, 0.17), blueAccent, { x: 1.515, y: 0.79, z: 0.43 }, { cast: false, receive: false });

  // Steering wheel: a proper ring, spokes and branded horn pad on a steer-responsive pivot.
  const steeringAssembly = new THREE.Group();
  steeringAssembly.position.set(0.8, 0.93, -0.61);
  steeringAssembly.rotation.y = -Math.PI / 2;
  interior.add(steeringAssembly);
  const steeringWheel = new THREE.Group();
  steeringAssembly.add(steeringWheel);
  const wheelLeather = new THREE.MeshStandardMaterial({ color: 0x090c11, roughness: 0.52, metalness: 0.12 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.052, 12, 48), wheelLeather);
  ring.castShadow = true;
  steeringWheel.add(ring);
  const spokeMaterial = new THREE.MeshStandardMaterial({ color: 0x536071, metalness: 0.85, roughness: 0.25 });
  for (const angle of [-Math.PI / 2, 0.2, Math.PI - 0.2]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(angle === -Math.PI / 2 ? 0.12 : 0.08, 0.32, 0.06), spokeMaterial);
    spoke.position.set(Math.sin(angle) * 0.2, Math.cos(angle) * 0.19, 0.012);
    spoke.rotation.z = -angle;
    steeringWheel.add(spoke);
  }
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.11, 24), darkMetal);
  horn.position.z = 0.06;
  steeringWheel.add(horn);
  const steeringMark = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.12), new THREE.MeshBasicMaterial({ map: createKageIdentityTexture(), transparent: true, toneMapped: false, side: THREE.DoubleSide }));
  steeringMark.position.z = 0.125;
  steeringWheel.add(steeringMark);

  // Pedal box and gear selector.
  const pedal = makeStandard(0x45505d, 0.52, 0.78);
  for (let i = 0; i < 3; i += 1) {
    const plate = addMesh(interior, new THREE.BoxGeometry(0.22, 0.065, 0.13), pedal, { x: 0.9 + (i % 2) * 0.18, y: 0.14, z: -0.97 + i * 0.27 });
    plate.rotation.z = -0.18;
    for (let rib = 0; rib < 3; rib += 1) addMesh(interior, new THREE.BoxGeometry(0.12, 0.012, 0.012), darkMetal,
      { x: plate.position.x, y: 0.18, z: plate.position.z - 0.035 + rib * 0.035 }, { cast: false, receive: false });
  }
  addCylinder(interior, 0.035, 0.045, 0.56, darkMetal, { x: 0.42, y: 0.48, z: 0.42 }, { x: 0, y: 0, z: -0.32 }, 12);
  addMesh(interior, new THREE.SphereGeometry(0.12, 18, 14), new THREE.MeshPhysicalMaterial({ color: 0x1e2734, roughness: 0.28, metalness: 0.52, clearcoat: 0.5 }), { x: 0.34, y: 0.76, z: 0.42 });
  addMesh(interior, new THREE.BoxGeometry(0.48, 0.09, 0.5), softBlack, { x: 0.16, y: 0.41, z: 0.42 });

  // Door cards and blue ambient strip continue the exterior's interior identity.
  for (const side of [-1, 1]) {
    addMesh(interior, new THREE.BoxGeometry(1.9, 0.78, 0.09), softBlack, { x: -0.02, y: 1.14, z: side * 1.05 });
    addMesh(interior, new THREE.BoxGeometry(1.5, 0.03, 0.025), blueAccent, { x: 0.06, y: 1.47, z: side * 1.11 }, { cast: false, receive: false });
    addMesh(interior, new THREE.BoxGeometry(0.34, 0.035, 0.06), darkMetal, { x: -0.25, y: 1.25, z: side * 1.12 }, { cast: false, receive: false });
  }

  const interiorCamera = new THREE.PerspectiveCamera(64, 16 / 9, 0.05, 100);
  interiorCamera.position.set(-0.25, 1.45, -0.58);
  interiorCamera.rotation.order = 'YXZ';
  interiorCamera.rotation.set(-0.055, -Math.PI / 2, 0);
  interior.add(interiorCamera);

  return {
    interior,
    interiorCamera,
    steeringWheel,
    clusterState,
    wheelRotation: 0,
    steeringMark,
    setSteering(value) { steeringWheel.rotation.z = -value * 0.67; },
    updateTelemetry(data) { drawCluster(clusterState, data); },
  };
}

export class KageTruck {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'KAGE 6x4 premium tractor';
    scene.add(this.group);
    this.materials = {
      frame: new THREE.MeshStandardMaterial({ color: 0x202832, metalness: 0.78, roughness: 0.34 }),
      rail: new THREE.MeshStandardMaterial({ color: 0x38424d, metalness: 0.88, roughness: 0.31 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x090b0e, roughness: 0.8, metalness: 0.02 }),
      silver: new THREE.MeshStandardMaterial({ color: 0x738091, metalness: 0.88, roughness: 0.28 }),
      black: new THREE.MeshStandardMaterial({ color: 0x11161d, metalness: 0.68, roughness: 0.42 }),
      blue: new THREE.MeshStandardMaterial({ color: 0x0e46d3, metalness: 0.7, roughness: 0.25, emissive: 0x082777, emissiveIntensity: 0.8 }),
      red: new THREE.MeshStandardMaterial({ color: 0x72151c, emissive: 0x7d0910, emissiveIntensity: 0.55, roughness: 0.28 }),
    };
    this.cabParts = addCab();
    this.group.add(this.cabParts.cab);
    this.buildChassis();
    this.wheels = WHEEL_ANCHORS.map((anchor, index) => buildWheel(index < 2, anchor, anchor.z < 0 ? -1 : 1, this.materials));
    this.wheels.forEach((wheel) => this.group.add(wheel.pivot));
    this.buildRearHardware();
    this.cockpit = buildInterior(this.group);
    this.interiorCamera = this.cockpit.interiorCamera;
    this.lightsOn = false;
    this.brakeLightsOn = false;
  }

  buildChassis() {
    const { frame, rail, black, silver, blue } = this.materials;
    // Pair of deep, realistic frame rails with crossmembers and a visible fifth-wheel deck.
    for (const side of [-1, 1]) {
      addMesh(this.group, new THREE.BoxGeometry(7.2, 0.28, 0.22), rail, { x: -0.85, y: -0.53, z: side * 0.62 });
      addMesh(this.group, new THREE.BoxGeometry(2.2, 0.15, 0.2), frame, { x: 1.42, y: -0.48, z: side * 0.62 });
      for (const x of [-3.7, -2.6, -1.4, 0.2, 1.6]) {
        addMesh(this.group, new THREE.BoxGeometry(0.18, 0.19, 1.38), frame, { x, y: -0.47, z: 0 });
      }
      addMesh(this.group, new THREE.BoxGeometry(1.7, 0.08, 0.38), black, { x: -3.92, y: -0.33, z: side * 0.56 });
      addMesh(this.group, new THREE.BoxGeometry(1.6, 0.06, 0.35), blue, { x: -3.95, y: -0.24, z: side * 0.56 }, { cast: false, receive: false });
    }
    addMesh(this.group, new THREE.BoxGeometry(2.05, 0.2, 1.75), new THREE.MeshPhysicalMaterial({ color: 0x252b34, metalness: 0.84, roughness: 0.28 }), { x: -3.78, y: -0.12, z: 0 });
    const fifthWheel = addMesh(this.group, new THREE.CylinderGeometry(0.86, 0.92, 0.14, 32), new THREE.MeshStandardMaterial({ color: 0x272d35, metalness: 0.82, roughness: 0.47 }), { x: -3.55, y: 0.02, z: 0 });
    fifthWheel.rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) {
      const fuel = addCylinder(this.group, 0.34, 0.34, 1.7, new THREE.MeshStandardMaterial({ color: 0x485461, metalness: 0.86, roughness: 0.32 }), { x: -1.65, y: -0.36, z: side * 1.0 }, { x: Math.PI / 2, y: 0, z: 0 }, 22);
      fuel.rotation.x = Math.PI / 2;
      addMesh(this.group, new THREE.BoxGeometry(1.85, 0.08, 0.56), this.materials.black, { x: -1.1, y: -0.58, z: side * 1.07 });
    }
  }

  buildRearHardware() {
    const { frame, rail, silver, black, blue, red } = this.materials;
    for (const side of [-1, 1]) {
      addCylinder(this.group, 0.11, 0.14, 1.9, frame, { x: -2.25, y: 1.32, z: side * 0.88 }, { x: Math.PI / 2, y: 0, z: 0 }, 12);
      const exhaustTip = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.28, 14), silver);
      exhaustTip.position.set(-2.25, 2.28, side * 0.88);
      exhaustTip.rotation.z = Math.PI / 2;
      this.group.add(exhaustTip);
      addMesh(this.group, new THREE.BoxGeometry(0.64, 0.48, 0.18), black, { x: -1.68, y: -0.66, z: side * 1.2 });
      addMesh(this.group, new THREE.BoxGeometry(0.1, 0.25, 0.08), blue, { x: -1.55, y: -0.66, z: side * 1.31 }, { cast: false, receive: false });
    }
    addMesh(this.group, new THREE.BoxGeometry(0.34, 0.3, 2.44), black, { x: -4.17, y: -0.14, z: 0 });
    for (const side of [-1, 1]) {
      addMesh(this.group, new THREE.BoxGeometry(0.08, 0.2, 0.56), red, { x: -4.36, y: 0.03, z: side * 0.88 }, { cast: false, receive: false });
      addMesh(this.group, new THREE.BoxGeometry(0.08, 0.05, 0.62), new THREE.MeshStandardMaterial({ color: 0xff312c, emissive: 0xff140b, emissiveIntensity: 0.75 }), { x: -4.37, y: -0.11, z: side * 0.88 }, { cast: false, receive: false });
    }
    addMesh(this.group, new THREE.BoxGeometry(0.38, 0.34, 1.45), frame, { x: -3.25, y: -0.83, z: 0 });
    for (const x of [-3.52, -2.48]) {
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.32, 14), silver);
      axle.position.set(x, -0.86, 0);
      axle.rotation.x = Math.PI / 2;
      this.group.add(axle);
      for (const side of [-1, 1]) {
        for (let leaf = 0; leaf < 4; leaf += 1) {
          const spring = addMesh(this.group, new THREE.BoxGeometry(1.1 - leaf * 0.09, 0.035, 0.09), rail,
            { x: x - 0.06, y: -0.58 - leaf * 0.055, z: side * 0.73 }, { cast: false, receive: true });
          spring.rotation.z = (side > 0 ? 1 : -1) * 0.02;
        }
      }
    }
  }

  syncBody(telemetry) {
    const { position, rotation } = telemetry;
    this.group.position.set(position.x, position.y, position.z);
    this.group.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    this.group.updateMatrixWorld(true);
  }

  updateSteering(steer, wheelRotations = []) {
    const wheelSteer = steer * 0.44;
    for (let i = 0; i < this.wheels.length; i += 1) {
      const wheel = this.wheels[i];
      if (wheel.steerable) wheel.pivot.rotation.y = wheelSteer;
      wheel.spin.rotation.z = wheelRotations[i] ?? wheel.spin.rotation.z;
    }
    this.cockpit.setSteering(steer);
  }

  updateTelemetry(telemetry) {
    this.cockpit.updateTelemetry(telemetry);
  }

  setLighting(engineOn, braking = false) {
    this.lightsOn = engineOn;
    this.brakeLightsOn = braking;
    const intensity = engineOn ? 4.4 : 1.6;
    this.cabParts.lampLens.emissiveIntensity = intensity;
    this.cabParts.purpleLamp.emissiveIntensity = engineOn ? 2.6 : 1.15;
    this.materials.red.emissiveIntensity = braking ? 2.7 : engineOn ? 0.8 : 0.25;
  }

  dispose() {
    this.group.traverse((object) => {
      if (!object.isMesh) return;
      object.geometry?.dispose?.();
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose?.());
      else object.material?.dispose?.();
    });
    this.group.parent?.remove(this.group);
  }
}
