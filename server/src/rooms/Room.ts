import { randomUUID } from 'node:crypto';
import type { WebSocket } from 'ws';
import type {
  PlayerId,
  PlayerInfo,
  RoomCode,
  RoomPhase,
  RoomSnapshot,
  RaceResultEntry,
  ServerMessage,
  DuckCosmetics,
} from '@duckrush/shared';
import { COUNTDOWN_LEAD_MS, MAX_PLAYERS_PER_ROOM, RACE_TIMEOUT_MS } from '@duckrush/shared';
import { logger } from '../logger';

interface PlayerEntry {
  info: PlayerInfo;
  ws: WebSocket | null;
}

function send(ws: WebSocket | null, msg: ServerMessage) {
  if (!ws || ws.readyState !== ws.OPEN) return;
  ws.send(JSON.stringify(msg));
}

export class Room {
  readonly code: RoomCode;
  readonly seed: number;
  phase: RoomPhase = 'lobby';
  hostId: PlayerId;

  private readonly players = new Map<PlayerId, PlayerEntry>();
  private readonly finishedOrder: PlayerId[] = [];
  private readonly finishTimes = new Map<PlayerId, number>();
  private countdownTimer: NodeJS.Timeout | null = null;
  private raceTimeoutTimer: NodeJS.Timeout | null = null;
  lastActivity = Date.now();

  constructor(code: RoomCode, seed: number, hostWs: WebSocket, hostName: string, hostCosmetics: DuckCosmetics) {
    this.code = code;
    this.seed = seed;
    const hostId = randomUUID();
    this.hostId = hostId;
    this.players.set(hostId, {
      ws: hostWs,
      info: { id: hostId, name: hostName, ...hostCosmetics, isHost: true, connected: true, ready: false },
    });
  }

  get hostPlayerId(): PlayerId {
    return this.hostId;
  }

  addPlayer(ws: WebSocket, name: string, cosmetics: DuckCosmetics): PlayerInfo | { error: string } {
    if (this.phase !== 'lobby') return { error: 'Race already started' };
    const connectedCount = [...this.players.values()].filter((p) => p.info.connected).length;
    if (connectedCount >= MAX_PLAYERS_PER_ROOM) return { error: 'Room is full' };

    const id = randomUUID();
    const info: PlayerInfo = { id, name, ...cosmetics, isHost: false, connected: true, ready: false };
    this.players.set(id, { ws, info });
    this.touch();
    return info;
  }

  removePlayer(playerId: PlayerId) {
    const entry = this.players.get(playerId);
    if (!entry) return;
    if (this.phase === 'lobby') {
      this.players.delete(playerId);
      if (playerId === this.hostId) {
        const next = [...this.players.values()][0];
        if (next) {
          this.hostId = next.info.id;
          next.info.isHost = true;
        }
      }
    } else {
      entry.info.connected = false;
      entry.ws = null;
      if (this.phase === 'racing' && this.finishedOrder.length >= this.connectedCount()) {
        this.finalizeResults();
      }
    }
    this.touch();
  }

  reattach(playerId: PlayerId, ws: WebSocket): PlayerInfo | null {
    const entry = this.players.get(playerId);
    if (!entry) return null;
    entry.ws = ws;
    entry.info.connected = true;
    this.touch();
    return entry.info;
  }

  getPlayer(playerId: PlayerId): PlayerInfo | undefined {
    return this.players.get(playerId)?.info;
  }

  toSnapshot(): RoomSnapshot {
    return {
      code: this.code,
      phase: this.phase,
      players: [...this.players.values()].map((p) => ({ ...p.info })),
      seed: this.seed,
      hostId: this.hostId,
    };
  }

  broadcast(msg: ServerMessage, exceptId?: PlayerId) {
    for (const [id, entry] of this.players) {
      if (id === exceptId) continue;
      send(entry.ws, msg);
    }
  }

  broadcastRoomUpdate() {
    this.broadcast({ type: 'roomUpdate', room: this.toSnapshot() });
  }

  connectedCount(): number {
    return [...this.players.values()].filter((p) => p.info.connected).length;
  }

  isEmpty(): boolean {
    return this.connectedCount() === 0;
  }

  isIdle(now: number, idleTimeoutMs: number): boolean {
    return now - this.lastActivity > idleTimeoutMs;
  }

  touch() {
    this.lastActivity = Date.now();
  }

  startCountdown() {
    if (this.phase !== 'lobby') return;
    this.phase = 'countdown';
    const serverNowMs = Date.now();
    const startAtMs = serverNowMs + COUNTDOWN_LEAD_MS;
    this.broadcast({ type: 'countdownStart', serverNowMs, startAtMs });

    this.countdownTimer = setTimeout(() => this.startRacing(startAtMs), COUNTDOWN_LEAD_MS);
    this.touch();
  }

  private startRacing(startAtMs: number) {
    this.phase = 'racing';
    this.finishedOrder.length = 0;
    this.finishTimes.clear();
    this.broadcast({
      type: 'raceStart',
      serverNowMs: Date.now(),
      startAtMs,
      seed: this.seed,
    });
    this.raceTimeoutTimer = setTimeout(() => this.forceFinishResults(), RACE_TIMEOUT_MS);
    this.touch();
  }

  relayRaceUpdate(
    senderId: PlayerId,
    msg: { t: number; x: number; z: number; hdg: number; hit?: boolean },
  ) {
    if (this.phase !== 'racing') return;
    this.broadcast(
      {
        type: 'peerUpdate',
        playerId: senderId,
        t: msg.t,
        x: msg.x,
        z: msg.z,
        hdg: msg.hdg,
        hit: msg.hit,
      },
      senderId,
    );
  }

  recordFinish(playerId: PlayerId, finishTimeMs: number) {
    if (this.phase !== 'racing') return;
    if (this.finishTimes.has(playerId)) return;
    this.finishTimes.set(playerId, finishTimeMs);
    this.finishedOrder.push(playerId);
    this.touch();

    if (this.finishedOrder.length >= this.connectedCount()) {
      this.finalizeResults();
    }
  }

  private forceFinishResults() {
    if (this.phase === 'racing') this.finalizeResults();
  }

  private finalizeResults() {
    if (this.raceTimeoutTimer) {
      clearTimeout(this.raceTimeoutTimer);
      this.raceTimeoutTimer = null;
    }
    this.phase = 'results';

    const ranking: RaceResultEntry[] = [];
    let rank = 1;
    for (const playerId of this.finishedOrder) {
      const info = this.getPlayer(playerId);
      if (!info) continue;
      ranking.push({
        playerId,
        name: info.name,
        finishTimeMs: this.finishTimes.get(playerId) ?? null,
        rank: rank++,
      });
    }
    for (const [id, entry] of this.players) {
      if (this.finishTimes.has(id)) continue;
      ranking.push({ playerId: id, name: entry.info.name, finishTimeMs: null, rank: rank++ });
    }

    this.broadcast({ type: 'results', ranking });
    logger.info(`[room ${this.code}] race finished`, ranking.map((r) => `${r.name}:${r.rank}`));
    this.touch();
  }

  dispose() {
    if (this.countdownTimer) clearTimeout(this.countdownTimer);
    if (this.raceTimeoutTimer) clearTimeout(this.raceTimeoutTimer);
  }
}
