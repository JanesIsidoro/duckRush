// World / track dimensions (arbitrary Three.js units, roughly meters)
export const RIVER_WIDTH = 12;
export const TRACK_LENGTH = 400;

// Rock generation
export const ROCK_COUNT = 60;
export const ROCK_MIN_GAP_Z = 5;
export const ROCK_SAFE_START_Z = 20; // no rocks before this, gives players time to react
export const ROCK_SAFE_END_MARGIN = 15; // no rocks within this distance of the finish line
export const ROCK_MIN_RADIUS = 0.8;
export const ROCK_MAX_RADIUS = 1.7;
export const ROCK_NAVIGABLE_BAND = 0.85; // fraction of river width rocks can spawn within

// Duck movement
export const DUCK_RADIUS = 0.6;
export const FORWARD_SPEED = 8; // units/sec, base downstream flow rate
export const LATERAL_SPEED = 7; // units/sec at full steering deflection

// Rock collision penalty
export const HIT_SPEED_MULTIPLIER = 0.3;
export const HIT_SLOWDOWN_MS = 400;
export const HIT_LATERAL_IMPULSE = 2.5;
export const HIT_IMMUNITY_MS = 600;

// Networking
export const RACE_UPDATE_HZ = 10;
export const RACE_TIMEOUT_MS = 3 * 60 * 1000;
export const COUNTDOWN_LEAD_MS = 3500;
export const MAX_PLAYERS_PER_ROOM = 8;
export const ROOM_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
