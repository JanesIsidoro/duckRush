import * as THREE from 'three';
import { DEFAULT_DUCK_COLOR, riverDropOffsetY } from '@duckrush/shared';
import type { DuckCosmeticIds } from './Duck';
import { buildDuckMesh, WING_BASE_Z } from './Duck';

const STALE_HIDE_MS = 3000;

// Remote players' ducks are never locally simulated — just visual "ghosts"
// smoothly following the last relayed position sample.
export class GhostDuck {
  readonly mesh: THREE.Group;
  readonly name: string;

  private targetX = 0;
  private targetZ = 0;
  private targetHdg = 0;
  private displayX = 0;
  private displayZ = 0;
  private displayHdg = 0;
  private lastReceivedAt = 0;
  private hasSample = false;
  private readonly wingL: THREE.Object3D | null;
  private readonly wingR: THREE.Object3D | null;

  constructor(
    readonly playerId: string,
    name: string,
    color: THREE.ColorRepresentation = DEFAULT_DUCK_COLOR,
    cosmetics?: DuckCosmeticIds,
  ) {
    this.name = name;
    this.mesh = buildDuckMesh(color, cosmetics);
    this.mesh.visible = false;
    this.wingL = this.mesh.getObjectByName('wingL') ?? null;
    this.wingR = this.mesh.getObjectByName('wingR') ?? null;
  }

  // Puts the duck on its start lane before any network sample arrives, so
  // every racer is visible lined up during the countdown.
  place(x: number, z: number) {
    this.targetX = this.displayX = x;
    this.targetZ = this.displayZ = z;
    this.targetHdg = this.displayHdg = 0;
    this.lastReceivedAt = performance.now();
    this.hasSample = true;
    this.mesh.visible = true;
    this.mesh.position.set(x, 0, z);
  }

  // Keeps the last sample alive (used while waiting for the start signal).
  keepAlive() {
    this.lastReceivedAt = performance.now();
  }

  receive(x: number, z: number, hdg: number) {
    this.targetX = x;
    this.targetZ = z;
    this.targetHdg = hdg;
    this.lastReceivedAt = performance.now();
    if (!this.hasSample) {
      this.displayX = x;
      this.displayZ = z;
      this.displayHdg = hdg;
      this.hasSample = true;
    }
    this.mesh.visible = true;
  }

  update(dt: number, nowMs: number) {
    if (!this.hasSample) return;
    if (nowMs - this.lastReceivedAt > STALE_HIDE_MS) {
      this.mesh.visible = false;
      return;
    }
    const smoothing = 1 - Math.pow(0.0001, dt);
    this.displayX += (this.targetX - this.displayX) * smoothing;
    this.displayZ += (this.targetZ - this.displayZ) * smoothing;
    this.displayHdg += (this.targetHdg - this.displayHdg) * smoothing;
    const dropY = riverDropOffsetY(this.displayZ);
    this.mesh.position.set(this.displayX, dropY, this.displayZ);
    this.mesh.rotation.y = -this.displayHdg;
    this.mesh.rotation.x = THREE.MathUtils.clamp(-dropY * 0.08, -0.5, 0.5);

    const flap = Math.sin(nowMs * 0.004) * 0.12;
    if (this.wingL) this.wingL.rotation.z = WING_BASE_Z + flap;
    if (this.wingR) this.wingR.rotation.z = -WING_BASE_Z - flap;
  }

  get progressZ(): number {
    return this.displayZ;
  }

  get x(): number {
    return this.displayX;
  }

  get z(): number {
    return this.displayZ;
  }

  get isVisible(): boolean {
    return this.mesh.visible;
  }
}
