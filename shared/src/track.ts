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
  TREE_COUNT,
  PLANT_COUNT,
  WATERFALL_COUNT,
  BANK_DECOR_MIN_OFFSET,
  BANK_DECOR_MAX_OFFSET,
  RIVER_DROP_Z,
  RIVER_DROP_LENGTH,
  RIVER_DROP_HEIGHT,
  RIVER_DROP_SAFE_MARGIN,
  FOOD_COUNT,
  FOOD_MIN_GAP_Z,
  FOOD_SAFE_START_Z,
  FOOD_SAFE_END_MARGIN,
  FOOD_NAVIGABLE_BAND,
} from './constants';

export interface RockSpec {
  x: number;
  z: number;
  radius: number;
}

export interface BankDecorSpec {
  x: number;
  z: number;
  side: -1 | 1;
  scale: number;
  rotationY: number;
  variant: number;
}

export interface WaterfallSpec {
  z: number;
  side: -1 | 1;
  scale: number;
}

export interface FoodSpec {
  x: number;
  z: number;
}

export interface TrackData {
  seed: number;
  length: number;
  width: number;
  rocks: RockSpec[];
  trees: BankDecorSpec[];
  plants: BankDecorSpec[];
  waterfalls: WaterfallSpec[];
  food: FoodSpec[];
}

function randomBankDecor(rng: () => number, minScale: number, maxScale: number): BankDecorSpec {
  const side: -1 | 1 = rng() < 0.5 ? -1 : 1;
  const offset = BANK_DECOR_MIN_OFFSET + rng() * (BANK_DECOR_MAX_OFFSET - BANK_DECOR_MIN_OFFSET);
  const x = side * (RIVER_WIDTH / 2 + offset);
  const z = rng() * TRACK_LENGTH;
  const scale = minScale + rng() * (maxScale - minScale);
  const rotationY = rng() * Math.PI * 2;
  const variant = Math.floor(rng() * 3);
  return { x, z, side, scale, rotationY, variant };
}

// Pure, deterministic: same seed always yields the same rocks and scenery.
// Both the server (for DNF/timeout bookkeeping) and every client call this
// directly with the room's seed rather than transmitting any of it over the
// wire. Decorations are cosmetic only (no collision), but are still driven
// off the shared seed so every player sees the same landmarks.
export function generateTrack(seed: number): TrackData {
  const rng = mulberry32(seed);
  const rocks: RockSpec[] = [];

  let z = ROCK_SAFE_START_Z;
  const zLimit = TRACK_LENGTH - ROCK_SAFE_END_MARGIN;
  const dropStart = RIVER_DROP_Z - RIVER_DROP_LENGTH / 2 - RIVER_DROP_SAFE_MARGIN;
  const dropEnd = RIVER_DROP_Z + RIVER_DROP_LENGTH / 2 + RIVER_DROP_SAFE_MARGIN;

  for (let i = 0; i < ROCK_COUNT && z < zLimit; i++) {
    z += ROCK_MIN_GAP_Z + rng() * ROCK_MIN_GAP_Z;
    if (z >= zLimit) break;
    if (z > dropStart && z < dropEnd) continue; // keep the waterfall clear of rocks
    const x = (rng() - 0.5) * RIVER_WIDTH * ROCK_NAVIGABLE_BAND;
    const radius = ROCK_MIN_RADIUS + rng() * (ROCK_MAX_RADIUS - ROCK_MIN_RADIUS);
    rocks.push({ x, z, radius });
  }

  const trees: BankDecorSpec[] = [];
  for (let i = 0; i < TREE_COUNT; i++) {
    trees.push(randomBankDecor(rng, 0.8, 1.5));
  }

  const plants: BankDecorSpec[] = [];
  for (let i = 0; i < PLANT_COUNT; i++) {
    plants.push(randomBankDecor(rng, 0.4, 0.9));
  }

  const food: FoodSpec[] = [];
  let foodZ = FOOD_SAFE_START_Z;
  const foodZLimit = TRACK_LENGTH - FOOD_SAFE_END_MARGIN;
  for (let i = 0; i < FOOD_COUNT && foodZ < foodZLimit; i++) {
    foodZ += FOOD_MIN_GAP_Z + rng() * FOOD_MIN_GAP_Z;
    if (foodZ >= foodZLimit) break;
    if (foodZ > dropStart && foodZ < dropEnd) continue; // don't spawn food into the falls
    const x = (rng() - 0.5) * RIVER_WIDTH * FOOD_NAVIGABLE_BAND;
    food.push({ x, z: foodZ });
  }

  const waterfalls: WaterfallSpec[] = [];
  for (let i = 0; i < WATERFALL_COUNT; i++) {
    const segment = TRACK_LENGTH / (WATERFALL_COUNT + 1);
    const wz = segment * (i + 1) + (rng() - 0.5) * segment * 0.4;
    const side: -1 | 1 = rng() < 0.5 ? -1 : 1;
    const scale = 0.9 + rng() * 0.6;
    waterfalls.push({ z: wz, side, scale });
  }

  return {
    seed,
    length: TRACK_LENGTH,
    width: RIVER_WIDTH,
    rocks,
    trees,
    plants,
    waterfalls,
    food,
  };
}

// Shared by the local duck and every ghost duck so everyone dips through the
// mid-course waterfall at the exact same z range, no matter which client is
// simulating them.
export function isInRiverDrop(z: number): boolean {
  return z > RIVER_DROP_Z - RIVER_DROP_LENGTH / 2 && z < RIVER_DROP_Z + RIVER_DROP_LENGTH / 2;
}

// A smooth 0 -> -height -> 0 arc: the duck sinks over the first half of the
// drop and rises back to river level (a "splashdown") over the second half.
export function riverDropOffsetY(z: number): number {
  const start = RIVER_DROP_Z - RIVER_DROP_LENGTH / 2;
  if (z <= start || z >= start + RIVER_DROP_LENGTH) return 0;
  const t = (z - start) / RIVER_DROP_LENGTH;
  return -RIVER_DROP_HEIGHT * Math.sin(t * Math.PI);
}
