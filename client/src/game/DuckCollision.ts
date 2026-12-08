import {
  DUCK_RADIUS,
  DUCK_HIT_SPEED_MULTIPLIER,
  DUCK_HIT_SLOWDOWN_MS,
  DUCK_HIT_LATERAL_IMPULSE,
  DUCK_HIT_IMMUNITY_MS,
  DUCK_COLLISION_GRACE_Z,
} from '@duckrush/shared';
import type { Duck } from './Duck';
import type { GhostDuck } from './GhostDuck';

// Each client only simulates its own duck (see the relay-model notes in
// RaceScreen/GhostDuck), so this checks the LOCAL duck against every visible
// ghost's last-known (interpolated) position and applies the bump penalty
// to the local duck only. Both players' clients run this independently, so
// a head-on bump feels roughly symmetric even though it's never perfectly
// synced — an intentional simplification consistent with the rock penalty
// model, not a physically authoritative collision.
export function checkDuckCollisions(
  duck: Duck,
  ghosts: Iterable<GhostDuck>,
  nowMs: number,
): boolean {
  if (!duck.canBeHit(nowMs)) return false;
  // Everyone starts side by side (overlapping in big rooms): no bumping
  // until the pack has had a moment to spread out.
  if (duck.z < DUCK_COLLISION_GRACE_Z) return false;

  for (const ghost of ghosts) {
    if (!ghost.isVisible || ghost.z < DUCK_COLLISION_GRACE_Z) continue;
    const dx = duck.x - ghost.x;
    const dz = duck.z - ghost.z;
    const dist = Math.hypot(dx, dz);
    if (dist < DUCK_RADIUS * 2) {
      const away = dx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dx);
      duck.applyHitPenalty(
        nowMs,
        away * DUCK_HIT_LATERAL_IMPULSE,
        DUCK_HIT_SPEED_MULTIPLIER,
        DUCK_HIT_SLOWDOWN_MS,
        DUCK_HIT_IMMUNITY_MS,
      );
      return true;
    }
  }
  return false;
}
