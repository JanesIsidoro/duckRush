import type { PlayerId, RoomCode } from '@duckrush/shared';
import { DEFAULT_DUCK_COLOR, DUCK_COLORS } from '@duckrush/shared';

export interface ConnectionContext {
  playerId: PlayerId | null;
  roomCode: RoomCode | null;
  baseUrl: string;
}

export function sanitizeName(raw: string): string {
  const trimmed = (raw ?? '').toString().trim().slice(0, 20);
  return trimmed.length > 0 ? trimmed : 'Player';
}

// Only accept colors from the fixed palette — keeps every client able to
// render every player without trusting arbitrary client-supplied strings.
export function sanitizeColor(raw: string): string {
  return (DUCK_COLORS as readonly string[]).includes(raw) ? raw : DEFAULT_DUCK_COLOR;
}
