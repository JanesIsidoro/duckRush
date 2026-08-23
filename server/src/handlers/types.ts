import type { PlayerId, RoomCode } from '@duckrush/shared';

export interface ConnectionContext {
  playerId: PlayerId | null;
  roomCode: RoomCode | null;
  baseUrl: string;
}

export function sanitizeName(raw: string): string {
  const trimmed = (raw ?? '').toString().trim().slice(0, 20);
  return trimmed.length > 0 ? trimmed : 'Player';
}
