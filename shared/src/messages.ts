import type { PlayerId, RoomCode, RoomSnapshot, RaceResultEntry } from './gameState';

// ---- Client -> Server ----
export interface DuckCosmetics {
  color: string;
  hat: string;
  neckwear: string;
  accessory: string;
}

export type ClientMessage =
  | ({ type: 'createRoom'; name: string } & DuckCosmetics)
  | ({ type: 'joinRoom'; code: RoomCode; name: string } & DuckCosmetics)
  | { type: 'setReady'; ready: boolean }
  | { type: 'startRace' } // host only; server validates
  | { type: 'raceUpdate'; t: number; x: number; z: number; hdg: number; hit?: boolean }
  | { type: 'finish'; finishTimeMs: number }
  | { type: 'ping' };

// ---- Server -> Client ----
export type ServerMessage =
  | { type: 'joined'; playerId: PlayerId; room: RoomSnapshot; qrDataUrl?: string }
  | { type: 'roomUpdate'; room: RoomSnapshot }
  | { type: 'errorMsg'; code: string; message: string }
  | { type: 'countdownStart'; serverNowMs: number; startAtMs: number }
  | { type: 'raceStart'; serverNowMs: number; startAtMs: number; seed: number }
  | { type: 'peerUpdate'; playerId: PlayerId; t: number; x: number; z: number; hdg: number; hit?: boolean }
  | { type: 'results'; ranking: RaceResultEntry[] }
  | { type: 'pong' };
