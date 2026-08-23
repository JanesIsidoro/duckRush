import * as THREE from 'three';
import { buildDuckMesh } from './Duck';

const GHOST_COLOR = 0x66c2ff;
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

  constructor(readonly playerId: string, name: string) {
    this.name = name;
    this.mesh = buildDuckMesh(GHOST_COLOR);
    this.mesh.visible = false;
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
    this.mesh.position.set(this.displayX, 0, this.displayZ);
    this.mesh.rotation.y = -this.displayHdg;
  }

  get progressZ(): number {
    return this.displayZ;
  }
}
