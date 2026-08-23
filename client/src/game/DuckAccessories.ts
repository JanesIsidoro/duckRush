import * as THREE from 'three';
import { DUCK_RADIUS } from '@duckrush/shared';

const R = DUCK_RADIUS;
const HEAD_TOP_Y = R * 1.95;
const HEAD_Y = R * 1.35;
const HEAD_Z = R * 0.95;
const NECK_Y = R * 1.05;
const NECK_Z = R * 0.75;
export const EYE_POSITIONS: ReadonlyArray<[number, number, number]> = [
  [R * 0.26, R * 1.45, R * 1.28],
  [-R * 0.26, R * 1.45, R * 1.28],
];

function mesh(geo: THREE.BufferGeometry, color: number, roughness = 0.7): THREE.Mesh {
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness }));
}

// ---- Hats ----

function buildTophat(): THREE.Object3D {
  const group = new THREE.Group();
  const brim = mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.55, R * 0.1, 16), 0x1a1a1a);
  brim.position.y = HEAD_TOP_Y;
  const crown = mesh(new THREE.CylinderGeometry(R * 0.38, R * 0.4, R * 0.7, 16), 0x1a1a1a);
  crown.position.y = HEAD_TOP_Y + R * 0.4;
  group.add(brim, crown);
  group.position.z = -R * 0.1;
  return group;
}

function buildCap(): THREE.Object3D {
  const group = new THREE.Group();
  const dome = mesh(new THREE.SphereGeometry(R * 0.52, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x2b5b8c);
  dome.position.y = HEAD_TOP_Y - R * 0.05;
  const brim = mesh(new THREE.CylinderGeometry(R * 0.4, R * 0.4, R * 0.06, 16, 1, false, 0, Math.PI), 0x1e4a72);
  brim.rotation.x = Math.PI / 2;
  brim.rotation.z = Math.PI;
  brim.position.set(0, HEAD_TOP_Y - R * 0.1, HEAD_Z + R * 0.45);
  group.add(dome, brim);
  return group;
}

function buildCrown(): THREE.Object3D {
  const group = new THREE.Group();
  const base = mesh(new THREE.CylinderGeometry(R * 0.45, R * 0.48, R * 0.28, 12), 0xf2c94c, 0.4);
  base.position.y = HEAD_TOP_Y + R * 0.12;
  group.add(base);
  const spikeCount = 5;
  for (let i = 0; i < spikeCount; i++) {
    const angle = (i / spikeCount) * Math.PI * 2;
    const spike = mesh(new THREE.ConeGeometry(R * 0.1, R * 0.28, 6), 0xf2c94c, 0.4);
    spike.position.set(
      Math.cos(angle) * R * 0.4,
      HEAD_TOP_Y + R * 0.4,
      HEAD_Z + Math.sin(angle) * R * 0.4,
    );
    group.add(spike);
  }
  const gem = mesh(new THREE.SphereGeometry(R * 0.08, 8, 6), 0xd43f3f, 0.3);
  gem.position.set(0, HEAD_TOP_Y + R * 0.15, HEAD_Z + R * 0.46);
  group.add(gem);
  return group;
}

function buildPartyHat(): THREE.Object3D {
  const group = new THREE.Group();
  const cone = mesh(new THREE.ConeGeometry(R * 0.38, R * 0.9, 10), 0xff6f9c, 0.6);
  cone.position.y = HEAD_TOP_Y + R * 0.45;
  const pompom = mesh(new THREE.SphereGeometry(R * 0.12, 8, 6), 0xffffff, 0.9);
  pompom.position.y = HEAD_TOP_Y + R * 0.9;
  group.add(cone, pompom);
  group.position.z = -R * 0.05;
  return group;
}

const HAT_BUILDERS: Record<string, (() => THREE.Object3D) | undefined> = {
  tophat: buildTophat,
  cap: buildCap,
  crown: buildCrown,
  party: buildPartyHat,
};

export function buildHat(id: string): THREE.Object3D | null {
  return HAT_BUILDERS[id]?.() ?? null;
}

// ---- Neckwear ----

function buildBowtie(): THREE.Object3D {
  const group = new THREE.Group();
  const color = 0xd43f3f;
  const left = mesh(new THREE.ConeGeometry(R * 0.24, R * 0.32, 6), color);
  left.rotation.z = Math.PI / 2;
  left.position.set(-R * 0.2, NECK_Y, NECK_Z);
  const right = mesh(new THREE.ConeGeometry(R * 0.24, R * 0.32, 6), color);
  right.rotation.z = -Math.PI / 2;
  right.position.set(R * 0.2, NECK_Y, NECK_Z);
  const knot = mesh(new THREE.SphereGeometry(R * 0.12, 8, 6), 0xb92f2f);
  knot.position.set(0, NECK_Y, NECK_Z);
  group.add(left, right, knot);
  return group;
}

function buildScarf(): THREE.Object3D {
  const torus = mesh(new THREE.TorusGeometry(R * 0.42, R * 0.14, 8, 16), 0xc1443c);
  torus.rotation.x = Math.PI / 2.3;
  torus.position.set(0, NECK_Y, NECK_Z * 0.7);
  return torus;
}

function buildLei(): THREE.Object3D {
  const group = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(R * 0.5, R * 0.08, 8, 16), 0x57d68d);
  ring.rotation.x = Math.PI / 2.3;
  ring.position.set(0, NECK_Y, NECK_Z * 0.7);
  group.add(ring);
  const petalColors = [0xff7ab8, 0xffcc33, 0xffffff];
  const petals = 7;
  for (let i = 0; i < petals; i++) {
    const angle = (i / petals) * Math.PI * 2;
    const petal = mesh(new THREE.SphereGeometry(R * 0.09, 8, 6), petalColors[i % petalColors.length]);
    petal.position.set(Math.cos(angle) * R * 0.5, NECK_Y + Math.sin(angle) * R * 0.18, NECK_Z * 0.7 + R * 0.1);
    group.add(petal);
  }
  return group;
}

const NECKWEAR_BUILDERS: Record<string, (() => THREE.Object3D) | undefined> = {
  bowtie: buildBowtie,
  scarf: buildScarf,
  lei: buildLei,
};

export function buildNeckwear(id: string): THREE.Object3D | null {
  return NECKWEAR_BUILDERS[id]?.() ?? null;
}

// ---- Accessories ----

function buildSunglasses(): THREE.Object3D {
  const group = new THREE.Group();
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 });
  const [right, left] = EYE_POSITIONS;
  const lensL = new THREE.Mesh(new THREE.SphereGeometry(R * 0.16, 10, 8), lensMat);
  lensL.scale.set(1, 0.85, 0.5);
  lensL.position.set(left[0], left[1], left[2] + R * 0.05);
  const lensR = new THREE.Mesh(new THREE.SphereGeometry(R * 0.16, 10, 8), lensMat);
  lensR.scale.set(1, 0.85, 0.5);
  lensR.position.set(right[0], right[1], right[2] + R * 0.05);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(R * 0.3, R * 0.04, R * 0.04), lensMat);
  bridge.position.set(0, HEAD_Y + R * 0.1, HEAD_Z + R * 0.3);
  group.add(lensL, lensR, bridge);
  return group;
}

function buildFlower(): THREE.Object3D {
  const group = new THREE.Group();
  const center = mesh(new THREE.SphereGeometry(R * 0.09, 8, 6), 0xffcc33, 0.5);
  const petalColors = [0xff7ab8, 0xffffff];
  const petals = 6;
  for (let i = 0; i < petals; i++) {
    const angle = (i / petals) * Math.PI * 2;
    const petal = mesh(new THREE.SphereGeometry(R * 0.08, 8, 6), petalColors[i % petalColors.length]);
    petal.scale.set(1, 0.6, 1);
    petal.position.set(Math.cos(angle) * R * 0.16, Math.sin(angle) * R * 0.16, 0);
    group.add(petal);
  }
  group.add(center);
  group.position.set(R * 0.55, HEAD_Y + R * 0.1, HEAD_Z * 0.5);
  return group;
}

function buildBackpack(): THREE.Object3D {
  const body = mesh(new THREE.BoxGeometry(R * 0.55, R * 0.6, R * 0.35), 0x7a5c3e, 0.9);
  body.position.set(0, R * 0.95, -R * 0.65);
  return body;
}

const ACCESSORY_BUILDERS: Record<string, (() => THREE.Object3D) | undefined> = {
  sunglasses: buildSunglasses,
  flower: buildFlower,
  backpack: buildBackpack,
};

export function buildAccessory(id: string): THREE.Object3D | null {
  return ACCESSORY_BUILDERS[id]?.() ?? null;
}
