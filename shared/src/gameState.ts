export type PlayerId = string;
export type RoomCode = string; // e.g. "QK3F"

export type RoomPhase = 'lobby' | 'countdown' | 'racing' | 'results';

export interface PlayerInfo {
  id: PlayerId;
  name: string;
  color: string;
  hat: string;
  neckwear: string;
  accessory: string;
  isHost: boolean;
  connected: boolean;
  ready: boolean;
}

export interface RoomSnapshot {
  code: RoomCode;
  phase: RoomPhase;
  players: PlayerInfo[];
  seed: number; // drives track.ts generation identically for all clients
  hostId: PlayerId;
}

export interface RaceResultEntry {
  playerId: PlayerId;
  name: string;
  finishTimeMs: number | null; // null = did not finish (DNF)
  rank: number;
}
