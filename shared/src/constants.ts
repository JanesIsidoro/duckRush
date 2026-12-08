// World / track dimensions (arbitrary Three.js units, roughly meters)
export const RIVER_WIDTH = 20;
export const TRACK_LENGTH = 600;

// Rock generation
export const ROCK_COUNT = 100;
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

// Duck-vs-duck collision (each client applies this to its own duck only
// when it detects an overlap with a ghost — see plan's relay-model notes)
export const DUCK_HIT_SPEED_MULTIPLIER = 0.5;
export const DUCK_HIT_SLOWDOWN_MS = 300;
export const DUCK_HIT_LATERAL_IMPULSE = 3;
export const DUCK_HIT_IMMUNITY_MS = 500;

// Duck customization — a fixed palette keeps ghost/local rendering simple
// and guarantees every client can render every player's chosen color
// without transmitting arbitrary strings.
export const DUCK_COLORS = [
  '#ffcc33', // yellow (default)
  '#ff5c5c', // red
  '#4fb0ff', // blue
  '#57d68d', // green
  '#c774ff', // purple
  '#ff9640', // orange
  '#ff7ab8', // pink
  '#37c9c1', // teal
] as const;
export const DEFAULT_DUCK_COLOR = DUCK_COLORS[0];

// Cosmetic slots — fixed id sets (not free text) so the server can validate
// them the same way it validates color, and every client can render every
// other player's picks without trusting arbitrary strings.
export const HAT_IDS = ['none', 'tophat', 'cap', 'crown', 'party'] as const;
export const NECKWEAR_IDS = ['none', 'bowtie', 'scarf', 'lei'] as const;
export const ACCESSORY_IDS = ['none', 'sunglasses', 'flower', 'backpack'] as const;
export const DEFAULT_HAT = HAT_IDS[0];
export const DEFAULT_NECKWEAR = NECKWEAR_IDS[0];
export const DEFAULT_ACCESSORY = ACCESSORY_IDS[0];

// Environment decoration (purely cosmetic, generated deterministically from
// the same seed so every client sees the same scenery — but never affects
// collision/gameplay, so nothing here is transmitted over the network).
export const TREE_COUNT = 480;
export const PLANT_COUNT = 380;
export const WATERFALL_COUNT = 5;
export const CLOUD_COUNT = 14;
export const BANK_DECOR_MIN_OFFSET = 1.5; // gap from the water's edge
export const BANK_DECOR_MAX_OFFSET = 24; // how deep the forest runs back from the bank

// Mid-course waterfall: the river drops down a short cliff partway through
// the run. Fixed (not seeded) since every client must render it in the same
// spot; rocks steer clear of it (see ROCK generation) so it stays a fun
// "whee, falling" moment rather than a hazard to dodge.
export const RIVER_DROP_Z = TRACK_LENGTH * 0.5;
export const RIVER_DROP_LENGTH = 8; // z-span the duck spends falling
export const RIVER_DROP_HEIGHT = 3.5; // world units the duck visually drops
export const RIVER_DROP_SAFE_MARGIN = 12; // no rocks within this distance of the drop, either side
export const RIVER_DROP_SPEED_BOOST = 1.5; // forward speed multiplier while falling

// Food pickups: floating on the river, eating one gives a brief forward
// speed boost. Spawned like rocks (increasing z with a random gap) so they
// spread evenly down the course; overlapping a rock is fine — grabbing food
// right next to a hazard is a reasonable risk/reward moment.
export const FOOD_COUNT = 70;
export const FOOD_MIN_GAP_Z = 6;
export const FOOD_SAFE_START_Z = 10; // no food before this, gives players a moment to get going
export const FOOD_SAFE_END_MARGIN = 15; // no food within this distance of the finish line
export const FOOD_RADIUS = 0.5;
export const FOOD_NAVIGABLE_BAND = 0.85; // fraction of river width food can spawn within
export const FOOD_SPEED_BOOST = 1.6; // forward speed multiplier while boosted
export const FOOD_BOOST_MS = 1800; // how long the boost lasts

// The race ends by widening the river into a lake around the finish line.
export const LAKE_RADIUS = RIVER_WIDTH * 1.5;
// After crossing the finish line, the duck keeps gliding forward briefly
// (decaying speed) instead of stopping dead on the line, so it visibly
// coasts out into the lake.
export const FINISH_COAST_DECAY = 1.4; // higher = stops sooner

// Networking
export const RACE_UPDATE_HZ = 10;
export const RACE_TIMEOUT_MS = 3 * 60 * 1000;
export const COUNTDOWN_LEAD_MS = 3500;
export const MAX_PLAYERS_PER_ROOM = 30;
export const ROOM_IDLE_TIMEOUT_MS = 30 * 60 * 1000;

// Race end: once the first duck crosses the line, everyone else gets this
// long to finish before the server closes the race and publishes results.
export const FINISH_GRACE_MS = 20_000;
// How often the server broadcasts the authoritative live standings.
export const STANDINGS_HZ = 4;
// Ducks start side by side (overlapping when the room is big), so duck-vs-
// duck bumps are disabled until everyone has spread out a little.
export const DUCK_COLLISION_GRACE_Z = 15;
// Max gap between neighbouring start lanes (shrinks when many players join).
export const LANE_MAX_SPACING = 1.8;
