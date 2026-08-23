import { mulberry32 } from './rng';
import {
  RIVER_WIDTH,
  TRACK_LENGTH,
  ROCK_COUNT,
  ROCK_MIN_GAP_Z,
  ROCK_SAFE_START_Z,
  ROCK_SAFE_END_MARGIN,
  ROCK_MIN_RADIUS,
  ROCK_MAX_RADIUS,
  ROCK_NAVIGABLE_BAND,
} from './constants';

export interface RockSpec {
  x: number;
  z: number;
  radius: number;
}

export interface TrackData {
  seed: number;
  length: number;
  width: number;
  rocks: RockSpec[];
}

// Pure, deterministic: same seed always yields the same rocks. Both the
// server (for DNF/timeout bookkeeping) and every client call this directly
// with the room's seed rather than transmitting the rock list over the wire.
export function generateTrack(seed: number): TrackData {
  const rng = mulberry32(seed);
  const rocks: RockSpec[] = [];

  let z = ROCK_SAFE_START_Z;
  const zLimit = TRACK_LENGTH - ROCK_SAFE_END_MARGIN;

  for (let i = 0; i < ROCK_COUNT && z < zLimit; i++) {
    z += ROCK_MIN_GAP_Z + rng() * ROCK_MIN_GAP_Z;
    if (z >= zLimit) break;
    const x = (rng() - 0.5) * RIVER_WIDTH * ROCK_NAVIGABLE_BAND;
    const radius = ROCK_MIN_RADIUS + rng() * (ROCK_MAX_RADIUS - ROCK_MIN_RADIUS);
    rocks.push({ x, z, radius });
  }

  return { seed, length: TRACK_LENGTH, width: RIVER_WIDTH, rocks };
}
