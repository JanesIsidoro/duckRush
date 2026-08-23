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
