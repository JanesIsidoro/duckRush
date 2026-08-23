import type { DuckCosmetics, PlayerId, RoomCode } from '@duckrush/shared';
import {
  ACCESSORY_IDS,
  DEFAULT_ACCESSORY,
  DEFAULT_DUCK_COLOR,
  DEFAULT_HAT,
  DEFAULT_NECKWEAR,
  DUCK_COLORS,
  HAT_IDS,
  NECKWEAR_IDS,
} from '@duckrush/shared';

export interface ConnectionContext {
  playerId: PlayerId | null;
  roomCode: RoomCode | null;
  baseUrl: string;
}

export function sanitizeName(raw: string): string {
  const trimmed = (raw ?? '').toString().trim().slice(0, 20);
  return trimmed.length > 0 ? trimmed : 'Player';
}

function sanitizeFromSet(raw: string, allowed: readonly string[], fallback: string): string {
  return allowed.includes(raw) ? raw : fallback;
}

// Every cosmetic field is only ever accepted from its fixed id/color set —
// keeps every client able to render every other player's picks without
// trusting arbitrary client-supplied strings.
export function sanitizeCosmetics(msg: { color: string; hat: string; neckwear: string; accessory: string }): DuckCosmetics {
  return {
    color: sanitizeFromSet(msg.color, DUCK_COLORS, DEFAULT_DUCK_COLOR),
    hat: sanitizeFromSet(msg.hat, HAT_IDS, DEFAULT_HAT),
    neckwear: sanitizeFromSet(msg.neckwear, NECKWEAR_IDS, DEFAULT_NECKWEAR),
    accessory: sanitizeFromSet(msg.accessory, ACCESSORY_IDS, DEFAULT_ACCESSORY),
  };
}

