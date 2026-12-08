import * as THREE from 'three';
import type { Duck } from './Duck';

// Simple chase camera that trails behind and above the duck, looking
// slightly ahead of it.
export class ChaseCamera {
  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  update(duck: Duck, dt: number) {
    const targetPos = new THREE.Vector3(duck.x * 0.6, 6, duck.z - 9);
    this.camera.position.lerp(targetPos, 1 - Math.pow(0.001, dt));
    const lookAt = new THREE.Vector3(duck.x, 1, duck.z + 8);
    this.camera.lookAt(lookAt);
  }
}

// "TV broadcast" camera for the host screen: frames the whole pack, centred
// between the leader and the last duck still racing, pulling up and back as
// the pack spreads out (clamped so the leader stays readable).
export class SpectatorCamera {
  private readonly lookAt = new THREE.Vector3(0, 0, 4);
  private initialized = false;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  update(leaderZ: number, tailZ: number, dt: number) {
    const spread = THREE.MathUtils.clamp(leaderZ - tailZ, 0, 20);
    const focusZ = leaderZ - spread * 0.4;
    const height = 9 + spread * 0.25;
    const back = 13 + spread * 0.3;

    const targetPos = new THREE.Vector3(0, height, focusZ - back);
    const targetLook = new THREE.Vector3(0, 0, focusZ + 5);
    if (!this.initialized) {
      this.camera.position.copy(targetPos);
      this.lookAt.copy(targetLook);
      this.initialized = true;
    } else {
      const k = 1 - Math.pow(0.002, dt);
      this.camera.position.lerp(targetPos, k);
      this.lookAt.lerp(targetLook, k);
    }
    this.camera.lookAt(this.lookAt);
  }
}
