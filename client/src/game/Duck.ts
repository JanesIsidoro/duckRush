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
} from '@duckrush/shared';

export function buildDuckMesh(bodyColor: THREE.ColorRepresentation = DEFAULT_DUCK_COLOR): THREE.Group {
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
  beak.position.set(0, DUCK_RADIUS * 1.3, DUCK_RADIUS * 1.45);
  group.add(beak);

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

  constructor(startZ = 0, color: THREE.ColorRepresentation = DEFAULT_DUCK_COLOR) {
    this.mesh = buildDuckMesh(color);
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

  update(dt: number, steer: number, nowMs: number) {
    if (nowMs >= this.slowdownUntil) {
      this.speedMultiplier = 1;
    }

    this.x += steer * LATERAL_SPEED * dt;
    this.x += this.lateralImpulse * dt * 4;
    this.lateralImpulse *= Math.max(0, 1 - dt * 8);

    const halfWidth = RIVER_WIDTH / 2 - DUCK_RADIUS;
    this.x = THREE.MathUtils.clamp(this.x, -halfWidth, halfWidth);

    this.z += FORWARD_SPEED * this.speedMultiplier * dt;

    this.heading = THREE.MathUtils.lerp(this.heading, steer * 0.5, dt * 6);

    this.syncMesh();
  }

  private syncMesh() {
    this.mesh.position.set(this.x, 0, this.z);
    this.mesh.rotation.y = -this.heading;
  }
}
