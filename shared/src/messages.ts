import type { PlayerId, RoomCode, RoomSnapshot, RaceResultEntry, StandingEntry } from './gameState';

// ---- Client -> Server ----
export interface DuckCosmetics {
  color: string;
  hat: string;
  neckwear: string;
  accessory: string;
}

export type ClientMessage =
  | { type: 'createRoom' } // creator becomes the spectator/host screen
  | ({ type: 'joinRoom'; code: RoomCode; name: string } & DuckCosmetics)
  | { type: 'setReady'; ready: boolean }
  | { type: 'startRace' } // host only; server validates
  | { type: 'resetRoom' } // host only: back to lobby for another race
  | { type: 'raceUpdate'; t: number; x: number; z: number; hdg: number; hit?: boolean }
  | { type: 'finish' }
  | { type: 'ping' };

// ---- Server -> Client ----
export type ServerMessage =
  | { type: 'joined'; playerId: PlayerId; room: RoomSnapshot; qrDataUrl?: string; joinUrl?: string }
  | { type: 'roomUpdate'; room: RoomSnapshot }
  | { type: 'errorMsg'; code: string; message: string }
  | {
      type: 'countdownStart';
      serverNowMs: number;
      startAtMs: number;
      seed: number;
      lanes: Record<PlayerId, number>; // start x per racer, all at z = 0
    }
  | { type: 'raceStart'; serverNowMs: number; startAtMs: number; seed: number }
  | { type: 'peerUpdate'; playerId: PlayerId; t: number; x: number; z: number; hdg: number; hit?: boolean }
  | { type: 'standings'; entries: StandingEntry[] } // already sorted: 1st place first
  | {
      type: 'playerFinished';
      playerId: PlayerId;
      rank: number;
      finishTimeMs: number;
      raceEndsAtMs: number; // server clock
      serverNowMs: number;
    }
  | { type: 'results'; ranking: RaceResultEntry[] }
  | { type: 'pong' };
