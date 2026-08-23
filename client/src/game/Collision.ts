import type { RockSpec } from '@duckrush/shared';
import { DUCK_RADIUS, HIT_LATERAL_IMPULSE } from '@duckrush/shared';
import type { Duck } from './Duck';

// Rocks are generated in increasing-z order. We keep a moving window pointer
// so per-frame collision cost stays roughly O(1) instead of scanning every
// rock every frame as the track grows long.
export class CollisionSystem {
  private readonly rocks: RockSpec[];
  private windowStart = 0;

  constructor(rocks: RockSpec[]) {
    this.rocks = rocks;
  }

  // Returns true if a collision penalty was just applied this frame.
  check(duck: Duck, nowMs: number): boolean {
    while (
      this.windowStart < this.rocks.length &&
      this.rocks[this.windowStart].z < duck.z - 5
    ) {
      this.windowStart++;
    }

    if (!duck.canBeHit(nowMs)) return false;

    for (let i = this.windowStart; i < this.rocks.length; i++) {
      const rock = this.rocks[i];
      if (rock.z > duck.z + 5) break;
      const dx = duck.x - rock.x;
      const dz = duck.z - rock.z;
      const dist = Math.hypot(dx, dz);
      if (dist < DUCK_RADIUS + rock.radius) {
        const away = dx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dx);
        duck.applyHitPenalty(nowMs, away * HIT_LATERAL_IMPULSE);
        return true;
      }
    }
    return false;
  }
}
