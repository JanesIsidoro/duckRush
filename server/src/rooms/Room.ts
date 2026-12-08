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
  StandingEntry,
} from '@duckrush/shared';
import {
  COUNTDOWN_LEAD_MS,
  DUCK_RADIUS,
  FINISH_GRACE_MS,
  LANE_MAX_SPACING,
  MAX_PLAYERS_PER_ROOM,
  RACE_TIMEOUT_MS,
  RIVER_WIDTH,
  STANDINGS_HZ,
  TRACK_LENGTH,
  randomSeed,
} from '@duckrush/shared';
import { logger } from '../logger';

interface PlayerEntry {
  info: PlayerInfo;
  ws: WebSocket | null;
  lastZ: number;
}

function send(ws: WebSocket | null, msg: ServerMessage) {
  if (!ws || ws.readyState !== ws.OPEN) return;
  ws.send(JSON.stringify(msg));
}

// A finish report is only accepted once the server has seen the duck get
// reasonably close to the line (position updates arrive at 10Hz, so the last
// one can lag the real crossing a little).
const FINISH_MIN_REPORTED_Z = TRACK_LENGTH * 0.9;

export class Room {
  readonly code: RoomCode;
  seed: number;
  phase: RoomPhase = 'lobby';
  readonly hostId: PlayerId;

  // The host is a spectator screen (TV): it never races and is not part of
  // `players`, but receives every broadcast.
  private hostWs: WebSocket | null;
  private readonly players = new Map<PlayerId, PlayerEntry>();
  private readonly finishedOrder: PlayerId[] = [];
  private readonly finishTimes = new Map<PlayerId, number>();
  private startAtMs = 0;
  private raceEndsAtMs = 0;
  private countdownTimer: NodeJS.Timeout | null = null;
  private raceTimeoutTimer: NodeJS.Timeout | null = null;
  private graceTimer: NodeJS.Timeout | null = null;
  private standingsTimer: NodeJS.Timeout | null = null;
  lastActivity = Date.now();

  constructor(code: RoomCode, seed: number, hostWs: WebSocket) {
    this.code = code;
    this.seed = seed;
    this.hostId = randomUUID();
    this.hostWs = hostWs;
  }

  get hostConnected(): boolean {
    return this.hostWs !== null;
  }

  addPlayer(ws: WebSocket, name: string, cosmetics: DuckCosmetics): PlayerInfo | { error: string } {
    if (this.phase !== 'lobby') return { error: 'Race already started' };
    if (this.connectedCount() >= MAX_PLAYERS_PER_ROOM) return { error: 'Room is full' };

    const id = randomUUID();
    const info: PlayerInfo = { id, name, ...cosmetics, connected: true, ready: false };
    this.players.set(id, { ws, info, lastZ: 0 });
    this.touch();
    return info;
  }

  // Returns true if the room should be torn down (the host left).
  removeConnection(playerId: PlayerId): boolean {
    if (playerId === this.hostId) {
      this.hostWs = null;
      this.broadcast({
        type: 'errorMsg',
        code: 'HOST_LEFT',
        message: 'The host screen disconnected. The race is over.',
      });
      return true;
    }

    const entry = this.players.get(playerId);
    if (!entry) return false;
    if (this.phase === 'lobby') {
      this.players.delete(playerId);
    } else {
      entry.info.connected = false;
      entry.ws = null;
      if (this.phase === 'racing') this.maybeFinishRace();
    }
    this.touch();
    this.broadcastRoomUpdate();
    return false;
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
    if (exceptId !== this.hostId) send(this.hostWs, msg);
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
    return !this.hostConnected && this.connectedCount() === 0;
  }

  isIdle(now: number, idleTimeoutMs: number): boolean {
    return now - this.lastActivity > idleTimeoutMs;
  }

  touch() {
    this.lastActivity = Date.now();
  }

  // Everyone starts on the same z line, spread evenly across the river so no
  // lane is closer to the action than another.
  private assignLanes(): Record<PlayerId, number> {
    const racers = [...this.players.values()].filter((p) => p.info.connected);
    // Shuffle so the same player doesn't always get the same edge lane.
    for (let i = racers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [racers[i], racers[j]] = [racers[j], racers[i]];
    }
    const n = racers.length;
    const usable = RIVER_WIDTH - 4 * DUCK_RADIUS;
    const spacing = n > 1 ? Math.min(LANE_MAX_SPACING, usable / (n - 1)) : 0;
    const lanes: Record<PlayerId, number> = {};
    racers.forEach((r, i) => {
      lanes[r.info.id] = (i - (n - 1) / 2) * spacing;
    });
    return lanes;
  }

  startCountdown() {
    if (this.phase !== 'lobby') return;
    if (this.connectedCount() === 0) return;
    this.phase = 'countdown';
    const serverNowMs = Date.now();
    const startAtMs = serverNowMs + COUNTDOWN_LEAD_MS;
    this.broadcast({
      type: 'countdownStart',
      serverNowMs,
      startAtMs,
      seed: this.seed,
      lanes: this.assignLanes(),
    });

    this.countdownTimer = setTimeout(() => this.startRacing(startAtMs), COUNTDOWN_LEAD_MS);
    this.touch();
  }

  private startRacing(startAtMs: number) {
    this.countdownTimer = null;
    this.phase = 'racing';
    this.startAtMs = startAtMs;
    this.raceEndsAtMs = 0;
    this.finishedOrder.length = 0;
    this.finishTimes.clear();
    for (const p of this.players.values()) p.lastZ = 0;
    this.broadcast({
      type: 'raceStart',
      serverNowMs: Date.now(),
      startAtMs,
      seed: this.seed,
    });
    this.raceTimeoutTimer = setTimeout(() => this.forceFinishResults(), RACE_TIMEOUT_MS);
    this.standingsTimer = setInterval(() => this.broadcastStandings(), 1000 / STANDINGS_HZ);
    this.touch();
    // Edge case: everyone disconnected during the countdown.
    this.maybeFinishRace();
  }

  relayRaceUpdate(
    senderId: PlayerId,
    msg: { t: number; x: number; z: number; hdg: number; hit?: boolean },
  ) {
    if (this.phase !== 'racing') return;
    const entry = this.players.get(senderId);
    if (!entry) return;
    if (Number.isFinite(msg.z)) entry.lastZ = Math.max(entry.lastZ, msg.z);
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

  private computeStandings(): StandingEntry[] {
    const entries: StandingEntry[] = [];
    for (const id of this.finishedOrder) {
      const p = this.players.get(id);
      if (!p) continue;
      entries.push({
        playerId: id,
        z: TRACK_LENGTH,
        finished: true,
        finishTimeMs: this.finishTimes.get(id) ?? null,
        connected: p.info.connected,
      });
    }
    const running = [...this.players.values()]
      .filter((p) => !this.finishTimes.has(p.info.id))
      .sort((a, b) => b.lastZ - a.lastZ);
    for (const p of running) {
      entries.push({
        playerId: p.info.id,
        z: p.lastZ,
        finished: false,
        finishTimeMs: null,
        connected: p.info.connected,
      });
    }
    return entries;
  }

  private broadcastStandings() {
    if (this.phase !== 'racing') return;
    this.broadcast({ type: 'standings', entries: this.computeStandings() });
  }

  recordFinish(playerId: PlayerId) {
    if (this.phase !== 'racing') return;
    if (this.finishTimes.has(playerId)) return;
    const entry = this.players.get(playerId);
    if (!entry) return;
    if (entry.lastZ < FINISH_MIN_REPORTED_Z) {
      logger.info(`[room ${this.code}] ignoring early finish from ${entry.info.name} (z=${entry.lastZ})`);
      return;
    }

    const now = Date.now();
    // Server clock is the single source of truth for times, so every
    // player's time is measured from the same start instant.
    const finishTimeMs = Math.max(0, now - this.startAtMs);
    entry.lastZ = TRACK_LENGTH;
    this.finishTimes.set(playerId, finishTimeMs);
    this.finishedOrder.push(playerId);
    this.touch();

    if (this.finishedOrder.length === 1) {
      this.raceEndsAtMs = now + FINISH_GRACE_MS;
      this.graceTimer = setTimeout(() => this.forceFinishResults(), FINISH_GRACE_MS);
    }

    this.broadcast({
      type: 'playerFinished',
      playerId,
      rank: this.finishedOrder.length,
      finishTimeMs,
      raceEndsAtMs: this.raceEndsAtMs,
      serverNowMs: now,
    });
    this.broadcastStandings();
    this.maybeFinishRace();
  }

  // Race ends as soon as no connected racer is still on the course.
  private maybeFinishRace() {
    if (this.phase !== 'racing') return;
    const stillRacing = [...this.players.values()].some(
      (p) => p.info.connected && !this.finishTimes.has(p.info.id),
    );
    if (!stillRacing) this.finalizeResults();
  }

  private forceFinishResults() {
    if (this.phase === 'racing') this.finalizeResults();
  }

  private clearRaceTimers() {
    if (this.raceTimeoutTimer) clearTimeout(this.raceTimeoutTimer);
    if (this.graceTimer) clearTimeout(this.graceTimer);
    if (this.standingsTimer) clearInterval(this.standingsTimer);
    if (this.countdownTimer) clearTimeout(this.countdownTimer);
    this.raceTimeoutTimer = null;
    this.graceTimer = null;
    this.standingsTimer = null;
    this.countdownTimer = null;
  }

  private finalizeResults() {
    this.clearRaceTimers();
    this.phase = 'results';

    const ranking: RaceResultEntry[] = this.computeStandings().map((s, i) => {
      const info = this.players.get(s.playerId)!.info;
      return {
        playerId: s.playerId,
        name: info.name,
        color: info.color,
        finishTimeMs: s.finishTimeMs,
        distance: s.z,
        rank: i + 1,
      };
    });

    this.broadcast({ type: 'results', ranking });
    logger.info(`[room ${this.code}] race finished`, ranking.map((r) => `${r.name}:${r.rank}`));
    this.touch();
  }

  // "Play again": same room code/QR, fresh track, everyone back to the lobby.
  resetToLobby() {
    if (this.phase !== 'results') return;
    this.clearRaceTimers();
    this.seed = randomSeed();
    this.finishedOrder.length = 0;
    this.finishTimes.clear();
    for (const [id, p] of this.players) {
      if (!p.info.connected) {
        this.players.delete(id);
        continue;
      }
      p.lastZ = 0;
      p.info.ready = false;
    }
    this.phase = 'lobby';
    this.touch();
    this.broadcastRoomUpdate();
  }

  dispose() {
    this.clearRaceTimers();
  }
}
