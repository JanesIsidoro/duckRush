export type PlayerId = string;
export type RoomCode = string; // e.g. "QK3F"

export type RoomPhase = 'lobby' | 'countdown' | 'racing' | 'results';

// Racers only — the host is a spectator screen and never appears here.
export interface PlayerInfo {
  id: PlayerId;
  name: string;
  color: string;
  hat: string;
  neckwear: string;
  accessory: string;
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
  color: string;
  finishTimeMs: number | null; // null = did not finish (DNF)
  distance: number; // last known z (for DNF ordering / display)
  rank: number;
}

export interface StandingEntry {
  playerId: PlayerId;
  z: number;
  finished: boolean;
  finishTimeMs: number | null;
  connected: boolean;
}
