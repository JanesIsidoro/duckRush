import * as THREE from 'three';
import type { TrackData, BankDecorSpec, WaterfallSpec, FoodSpec } from '@duckrush/shared';
import {
  CLOUD_COUNT,
  LAKE_RADIUS,
  TRACK_LENGTH,
  BANK_DECOR_MAX_OFFSET,
  FOOD_RADIUS,
  RIVER_DROP_Z,
  RIVER_DROP_LENGTH,
  RIVER_DROP_HEIGHT,
  riverDropOffsetY,
} from '@duckrush/shared';

const FOOD_FLOAT_HEIGHT = 0.35;

// Wraps the food InstancedMesh so RaceScreen can bob uneaten pieces each
// frame and pop one out of view the moment its duck eats it, without either
// side needing to know about the other's InstancedMesh bookkeeping.
export class FoodField {
  private readonly mesh: THREE.InstancedMesh;
  private readonly items: FoodSpec[];
  private readonly dummy = new THREE.Object3D();
  private readonly hidden = new Set<number>();

  constructor(items: FoodSpec[]) {
    this.items = items;
    const geo = new THREE.TorusGeometry(FOOD_RADIUS, FOOD_RADIUS * 0.42, 8, 14);
    const mat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.5 });
    this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(items.length, 1));
    items.forEach((item, i) => {
      this.dummy.position.set(item.x, FOOD_FLOAT_HEIGHT, item.z);
      this.dummy.rotation.set(Math.PI / 2, 0, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  get object(): THREE.Object3D {
    return this.mesh;
  }

  hide(index: number) {
    if (this.hidden.has(index)) return;
    this.hidden.add(index);
    this.dummy.position.set(0, -50, 0);
    this.dummy.scale.setScalar(0.001);
    this.dummy.updateMatrix();
    this.mesh.setMatrixAt(index, this.dummy.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.dummy.scale.setScalar(1);
  }

  update(nowMs: number) {
    for (let i = 0; i < this.items.length; i++) {
      if (this.hidden.has(i)) continue;
      const item = this.items[i];
      const bob = Math.sin(nowMs * 0.003 + i) * 0.15;
      this.dummy.position.set(item.x, FOOD_FLOAT_HEIGHT + bob, item.z);
      this.dummy.rotation.set(Math.PI / 2, 0, nowMs * 0.0015 + i);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export interface TrackMeshes {
  group: THREE.Group;
  finishZ: number;
  food: FoodField;
}

function buildTrees(trees: BankDecorSpec[]): THREE.Object3D[] {
  const objects: THREE.Object3D[] = [];
  const byVariant: BankDecorSpec[][] = [[], []];
  for (const tree of trees) byVariant[tree.variant % 2].push(tree);

  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.2, 1.4, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, Math.max(trees.length, 1));

  const coneGeo = new THREE.ConeGeometry(1, 2.2, 7);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x2f7a3f, roughness: 0.95 });
  const coneMesh = new THREE.InstancedMesh(coneGeo, coneMat, Math.max(byVariant[0].length, 1));

  const sphereGeo = new THREE.IcosahedronGeometry(1, 0);
  const sphereMat = new THREE.MeshStandardMaterial({ color: 0x3d8f4c, roughness: 0.95 });
  const sphereMesh = new THREE.InstancedMesh(sphereGeo, sphereMat, Math.max(byVariant[1].length, 1));

  const dummy = new THREE.Object3D();
  trees.forEach((tree, i) => {
    dummy.position.set(tree.x, tree.scale * 0.7, tree.z);
    dummy.rotation.set(0, tree.rotationY, 0);
    dummy.scale.setScalar(tree.scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);
  });
  trunkMesh.instanceMatrix.needsUpdate = true;
  objects.push(trunkMesh);

  byVariant[0].forEach((tree, i) => {
    dummy.position.set(tree.x, tree.scale * 2.1, tree.z);
    dummy.rotation.set(0, tree.rotationY, 0);
    dummy.scale.setScalar(tree.scale);
    dummy.updateMatrix();
    coneMesh.setMatrixAt(i, dummy.matrix);
  });
  coneMesh.instanceMatrix.needsUpdate = true;
  objects.push(coneMesh);

  byVariant[1].forEach((tree, i) => {
    dummy.position.set(tree.x, tree.scale * 1.9, tree.z);
    dummy.rotation.set(0, tree.rotationY, 0);
    dummy.scale.setScalar(tree.scale * 1.1);
    dummy.updateMatrix();
    sphereMesh.setMatrixAt(i, dummy.matrix);
  });
  sphereMesh.instanceMatrix.needsUpdate = true;
  objects.push(sphereMesh);

  return objects;
}

function buildPlants(plants: BankDecorSpec[]): THREE.Object3D {
  const geo = new THREE.IcosahedronGeometry(0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x5cb85c, roughness: 1 });
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(plants.length, 1));
  const dummy = new THREE.Object3D();
  plants.forEach((plant, i) => {
    dummy.position.set(plant.x, plant.scale * 0.4, plant.z);
    dummy.rotation.set(0, plant.rotationY, 0);
    dummy.scale.set(plant.scale, plant.scale * 0.7, plant.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function buildWaterfalls(waterfalls: WaterfallSpec[], riverWidth: number): THREE.Object3D[] {
  const objects: THREE.Object3D[] = [];
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6f6f68, roughness: 1 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0xbfe8ff,
    transparent: true,
    opacity: 0.75,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });

  for (const fall of waterfalls) {
    const bankX = fall.side * (riverWidth / 2);
    const outward = fall.side * 3 * fall.scale;

    const ledge = new THREE.Mesh(new THREE.BoxGeometry(3 * fall.scale, 2.5 * fall.scale, 2 * fall.scale), rockMat);
    ledge.position.set(bankX + outward * 0.6, 1.2 * fall.scale, fall.z);
    objects.push(ledge);

    const cascade = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6 * fall.scale, 3 * fall.scale),
      waterMat,
    );
    cascade.rotation.y = fall.side > 0 ? Math.PI / 2 : -Math.PI / 2;
    cascade.position.set(bankX + fall.side * 0.1, 1.4 * fall.scale, fall.z);
    objects.push(cascade);
  }

  return objects;
}

// The mid-course waterfall the duck actually falls down (see Duck.syncMesh /
// riverDropOffsetY), as opposed to the purely cosmetic bank-side waterfalls
// above. The chute mesh is bent with the same offset curve the duck follows
// so the water surface and the duck's fall line up.
function buildRiverDrop(riverWidth: number): THREE.Object3D[] {
  const objects: THREE.Object3D[] = [];

  const chuteGeo = new THREE.PlaneGeometry(riverWidth, RIVER_DROP_LENGTH, 1, 24);
  const pos = chuteGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const localY = pos.getY(i);
    const worldZ = RIVER_DROP_Z - localY;
    pos.setZ(i, riverDropOffsetY(worldZ));
  }
  chuteGeo.computeVertexNormals();
  const chuteMat = new THREE.MeshStandardMaterial({
    color: 0xdff4ff,
    transparent: true,
    opacity: 0.85,
    roughness: 0.15,
  });
  const chute = new THREE.Mesh(chuteGeo, chuteMat);
  chute.rotation.x = -Math.PI / 2;
  chute.position.set(0, 0.03, RIVER_DROP_Z);
  objects.push(chute);

  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.8,
    roughness: 0.6,
  });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(riverWidth, RIVER_DROP_LENGTH * 0.5), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, -RIVER_DROP_HEIGHT + 0.06, RIVER_DROP_Z);
  objects.push(foam);

  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x6f6f68, roughness: 1 });
  for (const side of [-1, 1] as const) {
    const cliff = new THREE.Mesh(
      new THREE.BoxGeometry(4, RIVER_DROP_HEIGHT + 1, RIVER_DROP_LENGTH + 2),
      cliffMat,
    );
    cliff.position.set(side * (riverWidth / 2 + 2), -RIVER_DROP_HEIGHT / 2 + 0.5, RIVER_DROP_Z);
    objects.push(cliff);
  }

  return objects;
}

function buildClouds(): THREE.Object3D {
  const geo = new THREE.IcosahedronGeometry(3, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, CLOUD_COUNT);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < CLOUD_COUNT; i++) {
    dummy.position.set(
      (Math.random() - 0.5) * 90,
      28 + Math.random() * 12,
      Math.random() * (TRACK_LENGTH + 60) - 30,
    );
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    const scale = 1.4 + Math.random() * 2;
    dummy.scale.set(scale * 1.6, scale * 0.6, scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

function buildLake(trackLength: number): THREE.Object3D {
  const geo = new THREE.CircleGeometry(LAKE_RADIUS, 48);
  const mat = new THREE.MeshStandardMaterial({ color: 0x1f6fb0, roughness: 0.3 });
  const lake = new THREE.Mesh(geo, mat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(0, 0.005, trackLength + LAKE_RADIUS * 0.45);
  return lake;
}

// Builds the river/bank/rock/finish-line geometry plus cosmetic scenery
// (trees, plants, waterfalls, clouds) from deterministic track data.
// Decorations use InstancedMesh so hundreds of them cost only a handful of
// draw calls, important for mobile GPU budgets.
export function buildTrack(track: TrackData): TrackMeshes {
  const group = new THREE.Group();

  const riverMat = new THREE.MeshStandardMaterial({ color: 0x2d7fd1, roughness: 0.35 });
  const dropStart = RIVER_DROP_Z - RIVER_DROP_LENGTH / 2;
  const dropEnd = RIVER_DROP_Z + RIVER_DROP_LENGTH / 2;
  // Split around the waterfall's gorge instead of one flat plane, so the
  // dip carved by buildRiverDrop() is actually visible rather than
  // masked by a flat water surface passing straight through it.
  for (const [zFrom, zTo] of [
    [-40, dropStart],
    [dropEnd, track.length],
  ] as const) {
    const riverGeo = new THREE.PlaneGeometry(track.width, zTo - zFrom, 1, 1);
    const river = new THREE.Mesh(riverGeo, riverMat);
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, 0, (zFrom + zTo) / 2);
    group.add(river);
  }

  // Wide enough to hold the forest — trees spawn up to BANK_DECOR_MAX_OFFSET
  // back from the water, plus a little margin so none hang off the edge.
  const bankWidth = BANK_DECOR_MAX_OFFSET + 6;
  const bankGeo = new THREE.PlaneGeometry(bankWidth, track.length + 40, 1, 1);
  const bankMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.9 });
  const leftBank = new THREE.Mesh(bankGeo, bankMat);
  leftBank.rotation.x = -Math.PI / 2;
  leftBank.position.set(-track.width / 2 - bankWidth / 2 + 0.05, -0.01, track.length / 2 - 20);
  group.add(leftBank);
  const rightBank = leftBank.clone();
  rightBank.position.x = track.width / 2 + bankWidth / 2 - 0.05;
  group.add(rightBank);

  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7a7a72, roughness: 1 });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, Math.max(track.rocks.length, 1));
  const dummy = new THREE.Object3D();
  track.rocks.forEach((rock, i) => {
    dummy.position.set(rock.x, rock.radius * 0.5, rock.z);
    dummy.scale.setScalar(rock.radius);
    dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
  });
  rockMesh.instanceMatrix.needsUpdate = true;
  group.add(rockMesh);

  for (const obj of buildTrees(track.trees)) group.add(obj);
  group.add(buildPlants(track.plants));
  for (const obj of buildWaterfalls(track.waterfalls, track.width)) group.add(obj);
  for (const obj of buildRiverDrop(track.width)) group.add(obj);
  group.add(buildClouds());
  group.add(buildLake(track.length));

  const food = new FoodField(track.food);
  group.add(food.object);

  const finishGeo = new THREE.PlaneGeometry(track.width, 1.5);
  const finishMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const finish = new THREE.Mesh(finishGeo, finishMat);
  finish.rotation.x = -Math.PI / 2;
  finish.position.set(0, 0.05, track.length);
  group.add(finish);

  return { group, finishZ: track.length, food };
}
