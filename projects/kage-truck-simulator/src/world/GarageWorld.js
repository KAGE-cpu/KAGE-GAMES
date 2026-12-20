import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PMREMGenerator } from 'three';
import { createKageWordmark } from '../models/BrandTextures.js';
import { addFixedBox, addKinematicBox } from '../physics/Colliders.js';

const Y_UP = new THREE.Vector3(0, 1, 0);

function seededRandom(seed = 19) {
  let value = seed >>> 0;
  return () => {
    value = (1664525 * value + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function canvasNoiseTexture(base, amplitude = 16, seed = 12) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  const image = context.createImageData(canvas.width, canvas.height);
  const random = seededRandom(seed);
  const srgb = new THREE.Color(base).getHex(THREE.SRGBColorSpace);
  const red = (srgb >> 16) & 0xff;
  const green = (srgb >> 8) & 0xff;
  const blue = srgb & 0xff;
  for (let i = 0; i < image.data.length; i += 4) {
    const noise = (random() - 0.5) * amplitude;
    image.data[i] = Math.max(0, Math.min(255, Math.round(red + noise)));
    image.data[i + 1] = Math.max(0, Math.min(255, Math.round(green + noise)));
    image.data[i + 2] = Math.max(0, Math.min(255, Math.round(blue + noise)));
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function makeBox(parent, geometry, material, position, castShadow = true, receiveShadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position.x, position.y, position.z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function makeBoxGeometry(size) {
  return new THREE.BoxGeometry(size.x, size.y, size.z);
}

function addStripLight(parent, position, size, color, intensity, point = true) {
  const housing = makeBox(parent, makeBoxGeometry(size), new THREE.MeshStandardMaterial({
    color: 0x111826,
    metalness: 0.58,
    roughness: 0.42,
  }), position, false, false);
  const emissive = makeBox(parent, makeBoxGeometry({ x: size.x * 0.88, y: size.y * 0.22, z: size.z * 0.82 }),
    new THREE.MeshBasicMaterial({ color, toneMapped: false }),
    { x: position.x, y: position.y - size.y * 0.2, z: position.z }, false, false);
  if (point) {
    const light = new THREE.PointLight(color, intensity, 10, 2);
    light.position.set(position.x, position.y - 0.25, position.z);
    light.castShadow = false;
    parent.add(light);
  }
  return { housing, emissive };
}

function createRoadGeometry(points, width) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)), false, 'centripetal');
  const segments = 220;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).setY(0).normalize();
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    for (const edge of [-1, 1]) {
      const position = center.clone().addScaledVector(side, edge * width * 0.5);
      positions.push(position.x, 0.025, position.z);
      uvs.push(t * 42, edge === -1 ? 0 : 1);
    }
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, curve };
}

function addRoadMark(parent, curve, distance, width, length, material, lateral = 0) {
  const t = Math.min(0.995, Math.max(0.005, distance / curve.getLength()));
  const center = curve.getPointAt(t);
  const tangent = curve.getTangentAt(t).setY(0).normalize();
  const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
  center.addScaledVector(side, lateral);
  const mark = makeBox(parent, new THREE.BoxGeometry(length, 0.012, width), material,
    { x: center.x, y: 0.043, z: center.z }, false, false);
  mark.rotation.y = -Math.atan2(tangent.z, tangent.x);
  return mark;
}

function addTreeBelt(parent) {
  const random = seededRandom(53);
  const positions = [];
  for (let i = 0; i < 30; i += 1) {
    const x = 17 + i * 3.45 + (random() - 0.5) * 2.4;
    const side = i % 2 === 0 ? -1 : 1;
    const z = side * (9.5 + random() * 13);
    const height = 4.0 + random() * 3.8;
    positions.push({ x, z, height, spread: 0.8 + random() * 0.7, yaw: random() * Math.PI * 2 });
  }
  const trunkGeometry = new THREE.CylinderGeometry(0.17, 0.26, 2.4, 7);
  const crownGeometry = new THREE.IcosahedronGeometry(1, 1);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x34291e, roughness: 0.92 });
  const crownMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x314f3b, roughness: 0.91 }),
    new THREE.MeshStandardMaterial({ color: 0x3c6045, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x273f34, roughness: 0.94 }),
  ];
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, positions.length);
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  const crownCounts = [positions.length, positions.length, positions.length];
  const crowns = crownMaterials.map((material, i) => {
    const mesh = new THREE.InstancedMesh(crownGeometry, material, crownCounts[i]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  });
  const dummy = new THREE.Object3D();
  positions.forEach((tree, index) => {
    dummy.position.set(tree.x, tree.height * 0.48, tree.z);
    dummy.rotation.set(0, tree.yaw, 0);
    dummy.scale.set(1, tree.height / 2.4, 1);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);
    for (let layer = 0; layer < crowns.length; layer += 1) {
      const offsetX = (layer - 1) * 0.48;
      dummy.position.set(tree.x + offsetX, tree.height * (0.55 + layer * 0.12), tree.z + (layer - 1) * 0.25);
      dummy.scale.set(tree.spread * (1.12 - layer * 0.12), tree.spread * (1.2 - layer * 0.06), tree.spread * (1.05 - layer * 0.08));
      dummy.rotation.set((random() - 0.5) * 0.22, tree.yaw + layer * 0.7, (random() - 0.5) * 0.2);
      dummy.updateMatrix();
      crowns[layer].setMatrixAt(index, dummy.matrix);
    }
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; parent.add(mesh); });
  parent.add(trunks);
}

function createGarageSign(parent) {
  const backingMaterial = new THREE.MeshPhysicalMaterial({ color: 0x030612, metalness: 0.48, roughness: 0.32, clearcoat: 0.8 });
  const frame = makeBox(parent, new THREE.BoxGeometry(8.7, 1.8, 0.2), backingMaterial, { x: -1.5, y: 5.35, z: -11.38 });
  const edge = makeBox(parent, new THREE.BoxGeometry(8.92, 1.96, 0.06), new THREE.MeshBasicMaterial({ color: 0x173cff, toneMapped: false }), { x: -1.5, y: 5.35, z: -11.5 }, false, false);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 1.58), new THREE.MeshBasicMaterial({ map: createKageWordmark(), transparent: true, toneMapped: false, side: THREE.DoubleSide }));
  face.position.set(-1.5, 5.35, -11.25);
  parent.add(face);
  const shadowGlow = new THREE.PointLight(0x124dff, 18, 18, 2);
  shadowGlow.position.set(-1.5, 5.25, -9.4);
  parent.add(shadowGlow);
  return { frame, edge, face };
}

class GarageDoor {
  constructor(world, R, parent) {
    this.open = 1;
    this.target = 1;
    this.closedX = 12.25;
    this.openX = 9.65;
    this.closedY = 2.62;
    this.openY = 7.9;
    this.openAngle = Math.PI / 2;
    const openRotation = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
    const doorGroup = new THREE.Group();
    doorGroup.position.set(this.openX, this.openY, 0);
    doorGroup.rotation.z = this.openAngle;
    parent.add(doorGroup);
    this.group = doorGroup;
    this.kinematicPosition = { x: this.openX, y: this.openY, z: 0 };
    this.kinematicRotation = { ...openRotation };
    const slatMaterial = new THREE.MeshStandardMaterial({ color: 0x202833, metalness: 0.62, roughness: 0.52 });
    const edgeMaterial = new THREE.MeshStandardMaterial({ color: 0x485462, metalness: 0.82, roughness: 0.32 });
    for (let i = 0; i < 11; i += 1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 12.55), i % 2 ? slatMaterial : edgeMaterial);
      slat.position.y = -1.82 + i * 0.36;
      slat.castShadow = true;
      doorGroup.add(slat);
    }
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.72), new THREE.MeshBasicMaterial({
      map: createKageWordmark({ width: 512, height: 160 }), transparent: true, side: THREE.DoubleSide, toneMapped: false,
    }));
    badge.rotation.y = Math.PI / 2;
    badge.position.set(-0.07, 0, 0);
    doorGroup.add(badge);
    this.kinematic = addKinematicBox(world, R, {
      center: this.kinematicPosition,
      halfExtents: { x: 0.13, y: 2.03, z: 6.25 },
      friction: 0.55,
      rotation: openRotation,
    });
  }

  setOpen(open) {
    this.target = open ? 1 : 0;
  }

  update(dt) {
    this.open += (this.target - this.open) * (1 - Math.exp(-2.35 * dt));
    if (Math.abs(this.target - this.open) < 0.002) this.open = this.target;
    const slide = THREE.MathUtils.smoothstep(this.open, 0, 0.45);
    const lift = THREE.MathUtils.smoothstep(this.open, 0.5, 1);
    const x = THREE.MathUtils.lerp(this.closedX, this.openX, slide);
    const y = THREE.MathUtils.lerp(this.closedY, this.openY, lift);
    const angle = this.openAngle * lift;
    this.group.position.set(x, y, 0);
    this.group.rotation.z = angle;
    this.kinematicPosition.x = x;
    this.kinematicPosition.y = y;
    this.kinematicRotation.z = Math.sin(angle / 2);
    this.kinematicRotation.w = Math.cos(angle / 2);
    this.kinematic.body.setNextKinematicTranslation(this.kinematicPosition);
    this.kinematic.body.setNextKinematicRotation(this.kinematicRotation);
  }
}

export function createGarageWorld(scene, renderer, physics) {
  const { world, R } = physics;
  scene.background = new THREE.Color(0x9bb9e6);
  scene.fog = new THREE.FogExp2(0x9bb9e6, 0.0032);
  const pmrem = new PMREMGenerator(renderer);
  const roomEnvironment = new RoomEnvironment();
  const environmentTarget = pmrem.fromScene(roomEnvironment, 0.04);
  scene.environment = environmentTarget.texture;
  scene.environmentIntensity = 0.7;
  roomEnvironment.dispose();
  pmrem.dispose();

  const root = new THREE.Group();
  root.name = 'KAGE service garage and north road';
  scene.add(root);

  const concreteTexture = canvasNoiseTexture('#4a4d55', 20, 7);
  concreteTexture.repeat.set(16, 12);
  const asphaltTexture = canvasNoiseTexture('#313943', 18, 43);
  asphaltTexture.repeat.set(46, 5);
  const grassTexture = canvasNoiseTexture('#526448', 26, 104);
  grassTexture.repeat.set(36, 22);

  const materials = {
    concrete: new THREE.MeshStandardMaterial({ map: concreteTexture, color: 0xd0d2d6, roughness: 0.8, metalness: 0.05 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x62646a, roughness: 0.93, metalness: 0.05 }),
    wallDark: new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 0.82, metalness: 0.3 }),
    asphalt: new THREE.MeshStandardMaterial({ map: asphaltTexture, color: 0x9fa6b0, roughness: 0.76, metalness: 0.04 }),
    grass: new THREE.MeshStandardMaterial({ map: grassTexture, color: 0xc8d1be, roughness: 1, metalness: 0 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xe1b22f, roughness: 0.72, metalness: 0.08 }),
    blueMetal: new THREE.MeshStandardMaterial({ color: 0x193c88, metalness: 0.76, roughness: 0.27 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x111822, metalness: 0.68, roughness: 0.34 }),
    whiteLine: new THREE.MeshBasicMaterial({ color: 0xdce7f5, toneMapped: false }),
    ledBlue: new THREE.MeshBasicMaterial({ color: 0x266cff, toneMapped: false }),
    ledViolet: new THREE.MeshBasicMaterial({ color: 0x8c48ff, toneMapped: false }),
  };

  const hemi = new THREE.HemisphereLight(0xb8d1ff, 0x242934, 1.45);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.7);
  sun.position.set(31, 28, -24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -48;
  sun.shadow.camera.right = 48;
  sun.shadow.camera.top = 42;
  sun.shadow.camera.bottom = -42;
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  const coolFill = new THREE.DirectionalLight(0x628cff, 0.55);
  coolFill.position.set(-12, 8, 8);
  scene.add(coolFill);

  // The broad, worn service-bay floor and its simplified collision slab.
  makeBox(root, new THREE.PlaneGeometry(29, 24), materials.concrete, { x: -1.5, y: 0, z: 0 }, false, true).rotation.x = -Math.PI / 2;
  addFixedBox(world, R, { center: { x: 60, y: -0.3, z: 0 }, halfExtents: { x: 82, y: 0.3, z: 18 }, friction: 0.92 });

  // Service garage shell: tall side walls, reinforced roof, and an open drive-through bay.
  makeBox(root, makeBoxGeometry({ x: 0.5, y: 8.7, z: 24 }), materials.wall, { x: -15.5, y: 4.35, z: 0 });
  makeBox(root, makeBoxGeometry({ x: 29, y: 8.7, z: 0.42 }), materials.wall, { x: -1.0, y: 4.35, z: -12.1 });
  makeBox(root, makeBoxGeometry({ x: 29, y: 8.7, z: 0.42 }), materials.wall, { x: -1.0, y: 4.35, z: 12.1 });
  // Header and flanking piers define the exit aperture without blocking the tractor.
  makeBox(root, makeBoxGeometry({ x: 0.52, y: 2.4, z: 14.3 }), materials.wall, { x: 12.25, y: 7.3, z: 0 });
  makeBox(root, makeBoxGeometry({ x: 0.52, y: 4.1, z: 1.6 }), materials.wall, { x: 12.25, y: 2.05, z: -7.15 });
  makeBox(root, makeBoxGeometry({ x: 0.52, y: 4.1, z: 1.6 }), materials.wall, { x: 12.25, y: 2.05, z: 7.15 });
  addFixedBox(world, R, { center: { x: -15.45, y: 4.35, z: 0 }, halfExtents: { x: 0.25, y: 4.35, z: 12 }, friction: 0.8 });
  addFixedBox(world, R, { center: { x: -1.0, y: 4.35, z: -12.0 }, halfExtents: { x: 14.5, y: 4.35, z: 0.21 }, friction: 0.8 });
  addFixedBox(world, R, { center: { x: -1.0, y: 4.35, z: 12.0 }, halfExtents: { x: 14.5, y: 4.35, z: 0.21 }, friction: 0.8 });
  addFixedBox(world, R, { center: { x: 12.25, y: 7.3, z: 0 }, halfExtents: { x: 0.26, y: 1.2, z: 7.15 }, friction: 0.8 });
  addFixedBox(world, R, { center: { x: 12.25, y: 2.05, z: -7.15 }, halfExtents: { x: 0.26, y: 2.05, z: 0.8 }, friction: 0.8 });
  addFixedBox(world, R, { center: { x: 12.25, y: 2.05, z: 7.15 }, halfExtents: { x: 0.26, y: 2.05, z: 0.8 }, friction: 0.8 });

  const roof = makeBox(root, makeBoxGeometry({ x: 30, y: 0.32, z: 24.4 }), materials.wallDark, { x: -1.0, y: 8.72, z: 0 });
  roof.castShadow = false;
  // Exposed roof trusses and repeating steel portal frames.
  for (let x = -13; x <= 11; x += 4) {
    makeBox(root, makeBoxGeometry({ x: 0.2, y: 0.34, z: 23.6 }), materials.darkMetal, { x, y: 8.32, z: 0 });
    makeBox(root, makeBoxGeometry({ x: 0.22, y: 8.1, z: 0.24 }), materials.darkMetal, { x, y: 4.2, z: -11.75 });
    makeBox(root, makeBoxGeometry({ x: 0.22, y: 8.1, z: 0.24 }), materials.darkMetal, { x, y: 4.2, z: 11.75 });
  }
  for (let x = -11; x <= 8; x += 6) {
    for (const z of [-6.7, 0, 6.7]) addStripLight(root, { x, y: 8.08, z }, { x: 3.9, y: 0.14, z: 1.25 }, 0xe6efff, 11, z === 0);
  }
  addStripLight(root, { x: 7.1, y: 6.4, z: -8.7 }, { x: 3.2, y: 0.16, z: 0.42 }, 0x3b6fff, 5, true);
  addStripLight(root, { x: 7.1, y: 6.4, z: 8.7 }, { x: 3.2, y: 0.16, z: 0.42 }, 0x8c55ff, 4, true);
  createGarageSign(root);

  // Workshop storage and service props along the rear and side walls.
  const benchTop = new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.72, roughness: 0.38 });
  const cabinetMaterial = new THREE.MeshStandardMaterial({ color: 0x1b2638, metalness: 0.62, roughness: 0.4 });
  for (const x of [-11, -7.4, -3.8, 5.5, 9]) {
    makeBox(root, new THREE.BoxGeometry(2.6, 1.02, 0.8), cabinetMaterial, { x, y: 0.54, z: -10.8 });
    makeBox(root, new THREE.BoxGeometry(2.7, 0.09, 0.88), benchTop, { x, y: 1.08, z: -10.8 });
    for (let drawer = 0; drawer < 3; drawer += 1) {
      makeBox(root, new THREE.BoxGeometry(0.68, 0.08, 0.045), materials.blueMetal,
        { x: x - 0.7 + drawer * 0.7, y: 0.36 + (drawer % 2) * 0.2, z: -10.37 }, false, false);
    }
  }
  for (const z of [-9.8, 9.8]) {
    for (let x = -12; x <= 8; x += 4) {
      const pile = new THREE.Group();
      pile.position.set(x, 0.32, z);
      root.add(pile);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.18, 10, 24), new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.96 }));
      tire.rotation.x = Math.PI / 2;
      tire.position.y = 0.1;
      pile.add(tire);
      const tire2 = tire.clone(); tire2.position.y = 0.46; pile.add(tire2);
      const tire3 = tire.clone(); tire3.position.y = 0.82; pile.add(tire3);
    }
  }
  // Wall-mounted service cabinets and blue-violet status bars.
  for (let i = 0; i < 7; i += 1) {
    const x = -12 + i * 3.2;
    makeBox(root, new THREE.BoxGeometry(1.0, 1.25, 0.18), materials.wallDark, { x, y: 2.9, z: 11.7 });
    makeBox(root, new THREE.BoxGeometry(0.64, 0.06, 0.08), i % 2 ? materials.ledBlue : materials.ledViolet,
      { x, y: 3.32, z: 11.56 }, false, false);
  }

  // Wet concrete breakup and strip-light pools; subtle color, not a flat mirror sheet.
  const puddleMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x27384f,
    metalness: 0.44,
    roughness: 0.18,
    transparent: true,
    opacity: 0.32,
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
    depthWrite: false,
  });
  for (const [x, z, sx, sz, hue] of [
    [-8.5, -3.5, 5.4, 1.15, 0], [-2.8, 4.8, 6.2, 1.35, 1], [4.1, -4.4, 5.6, 1.0, 0], [7.1, 4.6, 4.5, 1.3, 1], [-11.1, 5.3, 3.8, 0.9, 1],
  ]) {
    const patch = new THREE.Mesh(new THREE.CircleGeometry(1, 48), puddleMaterial);
    patch.rotation.x = -Math.PI / 2;
    patch.scale.set(sx, sz, 1);
    patch.position.set(x, 0.014, z);
    patch.material = puddleMaterial;
    root.add(patch);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(sx * 1.6, sz * 1.5), new THREE.MeshBasicMaterial({
      color: hue ? 0x6733b8 : 0x1749df, transparent: true, opacity: 0.055, toneMapped: false, depthWrite: false,
    }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(x, 0.016, z);
    root.add(glow);
  }

  // Yellow service-bay boundaries, wheel stops, drains and floor expansion joints.
  const floorLine = new THREE.MeshBasicMaterial({ color: 0xd6a934, toneMapped: false });
  for (const z of [-7.6, 7.6]) {
    makeBox(root, new THREE.BoxGeometry(22, 0.012, 0.1), floorLine, { x: -1.2, y: 0.016, z }, false, false);
  }
  for (const x of [-13, -8, -3, 2, 7]) {
    makeBox(root, new THREE.BoxGeometry(0.032, 0.008, 18), new THREE.MeshBasicMaterial({ color: 0x60646a, transparent: true, opacity: 0.35 }), { x, y: 0.014, z: 0 }, false, false);
  }
  for (let i = 0; i < 18; i += 1) {
    makeBox(root, new THREE.BoxGeometry(0.8, 0.025, 0.11), materials.darkMetal, { x: -14 + i * 1.5, y: 0.028, z: -5.5 }, false, false);
  }
  // Safety bollards framing the moving garage door.
  for (const z of [-7.6, 7.6]) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.25, 12), new THREE.MeshStandardMaterial({ color: 0xe0b344, metalness: 0.28, roughness: 0.62 }));
    bollard.position.set(11.45, 0.62, z);
    bollard.castShadow = true;
    root.add(bollard);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.18, 12), materials.darkMetal);
    collar.position.set(11.45, 0.18, z);
    root.add(collar);
  }

  // Outdoor apron, the short public road, painted lane markings, and landscape.
  const grass = makeBox(root, new THREE.PlaneGeometry(138, 100), materials.grass, { x: 75, y: -0.035, z: 0 }, false, true);
  grass.rotation.x = -Math.PI / 2;
  const roadPoints = [
    [9.2, 0, 0], [22, 0, 0], [37, 0, 0], [50, 0, 1.5], [63, 0, 5.6], [77, 0, 7.8], [91, 0, 5.1], [107, 0, -0.8], [124, 0, -3.2], [137, 0, -2.6],
  ];
  const roadData = createRoadGeometry(roadPoints, 10.8);
  const road = new THREE.Mesh(roadData.geometry, materials.asphalt);
  road.receiveShadow = true;
  road.castShadow = false;
  root.add(road);
  const shoulderMaterial = new THREE.MeshStandardMaterial({ color: 0x73756e, roughness: 0.96 });
  const shoulderData = createRoadGeometry(roadPoints, 13.2);
  const shoulder = new THREE.Mesh(shoulderData.geometry, shoulderMaterial);
  shoulder.position.y = -0.014;
  shoulder.receiveShadow = true;
  root.add(shoulder);
  const guardMaterial = new THREE.MeshStandardMaterial({ color: 0x77818b, metalness: 0.68, roughness: 0.36 });
  for (const side of [-1, 1]) {
    for (let distance = 12; distance < roadData.curve.getLength() - 6; distance += 4) {
      const t = Math.min(0.995, distance / roadData.curve.getLength());
      const center = roadData.curve.getPointAt(t);
      const tangent = roadData.curve.getTangentAt(t).setY(0).normalize();
      const lateral = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize().multiplyScalar(side * 7.1);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.82, 0.13), materials.darkMetal);
      post.position.copy(center).add(lateral).setY(0.42);
      post.castShadow = true;
      root.add(post);
      const yaw = -Math.atan2(tangent.z, tangent.x);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.24, 0.14), guardMaterial);
      rail.position.copy(center).add(lateral).setY(0.88);
      rail.rotation.y = yaw;
      root.add(rail);
      const postCenter = { x: post.position.x, y: 0.62, z: post.position.z };
      addFixedBox(world, R, { center: postCenter, halfExtents: { x: 0.12, y: 0.52, z: 0.12 }, friction: 0.72 });
      const railQuaternion = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
      addFixedBox(world, R, {
        center: { x: rail.position.x, y: 0.88, z: rail.position.z },
        halfExtents: { x: 1.9, y: 0.12, z: 0.11 },
        friction: 0.72,
        rotation: railQuaternion,
      });
    }
  }
  const white = materials.whiteLine;
  for (let distance = 15; distance < roadData.curve.getLength() - 2; distance += 7.5) {
    addRoadMark(root, roadData.curve, distance, 0.13, 3.6, white, 0);
  }
  for (const lateral of [-5.15, 5.15]) {
    for (let distance = 8; distance < roadData.curve.getLength() - 2; distance += 2) {
      addRoadMark(root, roadData.curve, distance, 0.12, 1.1, floorLine, lateral);
    }
  }
  addTreeBelt(root);

  // Simple distant ridges keep the garage opening grounded in a real, compact landscape.
  const mountainMaterial = new THREE.MeshStandardMaterial({ color: 0x667b7c, roughness: 0.98, metalness: 0 });
  const farGreen = new THREE.MeshStandardMaterial({ color: 0x51675f, roughness: 0.97 });
  for (let i = 0; i < 12; i += 1) {
    const geometry = new THREE.ConeGeometry(7 + (i % 4) * 2.2, 13 + (i % 3) * 4, 5);
    const hill = new THREE.Mesh(geometry, i % 2 ? mountainMaterial : farGreen);
    hill.position.set(56 + i * 10, 5.5, (i % 2 ? 1 : -1) * (36 + (i % 4) * 7));
    hill.rotation.y = i * 0.55;
    hill.scale.set(1.35, 1, 1.7);
    hill.receiveShadow = true;
    root.add(hill);
  }

  // Wayfinding marker, road lights and reflective steel poles.
  const sign = new THREE.Group();
  sign.position.set(33, 0, 8.2);
  root.add(sign);
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.2, 10), materials.darkMetal);
  signPost.position.y = 1.6; sign.add(signPost);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 2.25), materials.wallDark);
  signBoard.position.set(0, 2.6, 0); sign.add(signBoard);
  const signText = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.62), new THREE.MeshBasicMaterial({ map: createKageWordmark({ width: 512, height: 160 }), transparent: true, toneMapped: false, side: THREE.DoubleSide }));
  signText.position.set(0.09, 2.62, 0); signText.rotation.y = Math.PI / 2; sign.add(signText);
  for (const x of [28, 54, 82, 110]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 6.2, 8), materials.darkMetal);
    pole.position.set(x, 3.1, -8.8);
    root.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.06), materials.darkMetal);
    arm.position.set(x + 0.55, 5.95, -8.8); root.add(arm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.34), new THREE.MeshBasicMaterial({ color: 0xd9eaff, toneMapped: false }));
    lamp.position.set(x + 1.15, 5.88, -8.8); root.add(lamp);
  }

  const door = new GarageDoor(world, R, root);
  const glowBlue = new THREE.PointLight(0x1658ff, 9, 10, 2);
  glowBlue.position.set(-4.2, 0.45, -4.8);
  root.add(glowBlue);
  const glowViolet = new THREE.PointLight(0x8849ff, 5.5, 8, 2);
  glowViolet.position.set(5.7, 0.35, 4.1);
  root.add(glowViolet);

  // The one large static floor collider above handles road and apron contact.

  return {
    root,
    door,
    roadCurve: roadData.curve,
    materials,
    update(dt) { door.update(dt); },
    setDoorOpen(open) { door.setOpen(open); },
    dispose() {
      scene.remove(root);
      environmentTarget.dispose();
      concreteTexture.dispose();
      asphaltTexture.dispose();
      grassTexture.dispose();
    },
  };
}
