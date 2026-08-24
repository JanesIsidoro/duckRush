import type { FoodSpec } from '@duckrush/shared';
import { DUCK_RADIUS, FOOD_RADIUS } from '@duckrush/shared';
import type { Duck } from './Duck';

// Same moving-window approach as CollisionSystem: food is generated in
// increasing-z order, so per-frame cost stays roughly O(1) as the track
// grows long. Eating is tracked per instance so each item can only boost
// the duck once.
export class FoodSystem {
  private readonly food: FoodSpec[];
  private windowStart = 0;
  private readonly eaten = new Set<number>();

  constructor(food: FoodSpec[]) {
    this.food = food;
  }

  // Returns the index of the food item eaten this frame, or null.
  check(duck: Duck): number | null {
    while (
      this.windowStart < this.food.length &&
      this.food[this.windowStart].z < duck.z - 5
    ) {
      this.windowStart++;
    }

    for (let i = this.windowStart; i < this.food.length; i++) {
      const item = this.food[i];
      if (item.z > duck.z + 5) break;
      if (this.eaten.has(i)) continue;
      const dx = duck.x - item.x;
      const dz = duck.z - item.z;
      if (Math.hypot(dx, dz) < DUCK_RADIUS + FOOD_RADIUS) {
        this.eaten.add(i);
        return i;
      }
    }
    return null;
  }
}
