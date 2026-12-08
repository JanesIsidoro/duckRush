import * as THREE from 'three';
import {
  DUCK_RADIUS,
  FORWARD_SPEED,
  LATERAL_SPEED,
  RIVER_WIDTH,
  HIT_SPEED_MULTIPLIER,
  HIT_SLOWDOWN_MS,
  HIT_IMMUNITY_MS,
  DEFAULT_DUCK_COLOR,
  DEFAULT_HAT,
  DEFAULT_NECKWEAR,
  DEFAULT_ACCESSORY,
  RIVER_DROP_SPEED_BOOST,
  FOOD_SPEED_BOOST,
  FOOD_BOOST_MS,
  isInRiverDrop,
  riverDropOffsetY,
} from '@duckrush/shared';
import { buildAccessory, buildHat, buildNeckwear, EYE_POSITIONS } from './DuckAccessories';

export interface DuckCosmeticIds {
  hat: string;
  neckwear: string;
  accessory: string;
}

export const WING_BASE_Z = 0.4;

export function buildDuckMesh(
  bodyColor: THREE.ColorRepresentation = DEFAULT_DUCK_COLOR,
  cosmetics: DuckCosmeticIds = { hat: DEFAULT_HAT, neckwear: DEFAULT_NECKWEAR, accessory: DEFAULT_ACCESSORY },
): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(DUCK_RADIUS, 16, 12), bodyMat);
  body.scale.set(1, 0.85, 1.3);
  body.position.y = DUCK_RADIUS * 0.7;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(DUCK_RADIUS * 0.55, 14, 10), bodyMat);
  head.position.set(0, DUCK_RADIUS * 1.35, DUCK_RADIUS * 0.95);
  group.add(head);

  const beakMat = new THREE.MeshStandardMaterial({ color: 0xff8f1f, roughness: 0.7 });
  const beak = new THREE.Mesh(new THREE.ConeGeometry(DUCK_RADIUS * 0.22, DUCK_RADIUS * 0.45, 8), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.scale.set(1.4, 0.55, 1);
  beak.position.set(0, DUCK_RADIUS * 1.28, DUCK_RADIUS * 1.45);
  group.add(beak);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3 });
  for (const [ex, ey, ez] of EYE_POSITIONS) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(DUCK_RADIUS * 0.07, 8, 6), eyeMat);
    eye.position.set(ex, ey, ez);
    group.add(eye);
  }

  const tail = new THREE.Mesh(new THREE.ConeGeometry(DUCK_RADIUS * 0.28, DUCK_RADIUS * 0.55, 8), bodyMat);
  tail.rotation.x = -Math.PI / 2.6;
  tail.position.set(0, DUCK_RADIUS * 0.95, -DUCK_RADIUS * 1.1);
  group.add(tail);

  const wingGeo = new THREE.SphereGeometry(DUCK_RADIUS * 0.5, 10, 8);
  const wingL = new THREE.Mesh(wingGeo, bodyMat);
  wingL.name = 'wingL';
  wingL.scale.set(0.55, 0.35, 1.05);
  wingL.position.set(-DUCK_RADIUS * 0.92, DUCK_RADIUS * 0.85, DUCK_RADIUS * 0.1);
  wingL.rotation.z = WING_BASE_Z;
  group.add(wingL);

  const wingR = new THREE.Mesh(wingGeo, bodyMat);
  wingR.name = 'wingR';
  wingR.scale.set(0.55, 0.35, 1.05);
  wingR.position.set(DUCK_RADIUS * 0.92, DUCK_RADIUS * 0.85, DUCK_RADIUS * 0.1);
  wingR.rotation.z = -WING_BASE_Z;
  group.add(wingR);

  const hat = buildHat(cosmetics.hat);
  if (hat) group.add(hat);
  const neckwear = buildNeckwear(cosmetics.neckwear);
  if (neckwear) group.add(neckwear);
  const accessory = buildAccessory(cosmetics.accessory);
  if (accessory) group.add(accessory);

  return group;
}

export class Duck {
  readonly mesh: THREE.Group;
  x = 0;
  z = 0;
  heading = 0;

  private speedMultiplier = 1;
  private slowdownUntil = 0;
  private immuneUntil = 0;
  private lateralImpulse = 0;
  private foodBoostMultiplier = 1;
  private foodBoostUntil = 0;
  private readonly wingL: THREE.Object3D | null;
  private readonly wingR: THREE.Object3D | null;

  constructor(
    startZ = 0,
    color: THREE.ColorRepresentation = DEFAULT_DUCK_COLOR,
    cosmetics?: DuckCosmeticIds,
    startX = 0,
  ) {
    this.mesh = buildDuckMesh(color, cosmetics);
    this.wingL = this.mesh.getObjectByName('wingL') ?? null;
    this.wingR = this.mesh.getObjectByName('wingR') ?? null;
    this.x = startX;
    this.z = startZ;
    this.syncMesh();
  }

  canBeHit(nowMs: number): boolean {
    return nowMs >= this.immuneUntil;
  }

  applyHitPenalty(
    nowMs: number,
    awayFromX: number,
    speedMultiplier: number = HIT_SPEED_MULTIPLIER,
    slowdownMs: number = HIT_SLOWDOWN_MS,
    immunityMs: number = HIT_IMMUNITY_MS,
  ) {
    this.speedMultiplier = speedMultiplier;
    this.slowdownUntil = nowMs + slowdownMs;
    this.immuneUntil = nowMs + Math.max(slowdownMs, immunityMs);
    this.lateralImpulse += awayFromX;
  }

  // Eating food refreshes the boost window rather than stacking multipliers,
  // so grabbing several in a row extends the speed-up instead of spiraling.
  applyFoodBoost(
    nowMs: number,
    speedMultiplier: number = FOOD_SPEED_BOOST,
    durationMs: number = FOOD_BOOST_MS,
  ) {
    this.foodBoostMultiplier = speedMultiplier;
    this.foodBoostUntil = Math.max(this.foodBoostUntil, nowMs + durationMs);
  }

  isFoodBoosted(nowMs: number): boolean {
    return nowMs < this.foodBoostUntil;
  }

  update(dt: number, steer: number, nowMs: number) {
    if (nowMs >= this.slowdownUntil) {
      this.speedMultiplier = 1;
    }
    if (nowMs >= this.foodBoostUntil) {
      this.foodBoostMultiplier = 1;
    }

    this.x += steer * LATERAL_SPEED * dt;
    this.x += this.lateralImpulse * dt * 4;
    this.lateralImpulse *= Math.max(0, 1 - dt * 8);

    const halfWidth = RIVER_WIDTH / 2 - DUCK_RADIUS;
    this.x = THREE.MathUtils.clamp(this.x, -halfWidth, halfWidth);

    const dropBoost = isInRiverDrop(this.z) ? RIVER_DROP_SPEED_BOOST : 1;
    this.z += FORWARD_SPEED * this.speedMultiplier * this.foodBoostMultiplier * dropBoost * dt;

    this.heading = THREE.MathUtils.lerp(this.heading, steer * 0.5, dt * 6);

    this.animateWings(nowMs);
    this.syncMesh();
  }

  private animateWings(nowMs: number) {
    const flap = Math.sin(nowMs * 0.004) * 0.12;
    if (this.wingL) this.wingL.rotation.z = WING_BASE_Z + flap;
    if (this.wingR) this.wingR.rotation.z = -WING_BASE_Z - flap;
  }

  // Used after crossing the finish line: keeps gliding forward (caller
  // decays the distance passed in) so the duck visibly coasts into the
  // lake instead of stopping dead on the line.
  coastForward(deltaZ: number, nowMs: number) {
    this.z += deltaZ;
    this.animateWings(nowMs);
    this.syncMesh();
  }

  private syncMesh() {
    const dropY = riverDropOffsetY(this.z);
    this.mesh.position.set(this.x, dropY, this.z);
    this.mesh.rotation.y = -this.heading;
    this.mesh.rotation.x = THREE.MathUtils.clamp(-dropY * 0.08, -0.5, 0.5);
  }
}
