import type { WebSocket } from 'ws';
import type { DuckCosmetics, RoomCode } from '@duckrush/shared';
import { randomSeed, ROOM_IDLE_TIMEOUT_MS } from '@duckrush/shared';
import { Room } from './Room';
import { generateRoomCode } from './roomCode';
import { logger } from '../logger';

const CLEANUP_INTERVAL_MS = 60_000;

export class RoomManager {
  private readonly rooms = new Map<RoomCode, Room>();
  private cleanupTimer: NodeJS.Timeout | null = null;

  createRoom(hostWs: WebSocket, hostName: string, hostCosmetics: DuckCosmetics): Room {
    let code = generateRoomCode();
    while (this.rooms.has(code)) {
      code = generateRoomCode();
    }
    const room = new Room(code, randomSeed(), hostWs, hostName, hostCosmetics);
    this.rooms.set(code, room);
    logger.info(`room created: ${code}`);
    return room;
  }

  getRoom(code: RoomCode): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  removeRoom(code: RoomCode) {
    const room = this.rooms.get(code);
    room?.dispose();
    this.rooms.delete(code);
  }

  startCleanupSweep() {
    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [code, room] of this.rooms) {
        if (room.isEmpty() || room.isIdle(now, ROOM_IDLE_TIMEOUT_MS)) {
          logger.info(`cleaning up room ${code}`);
          this.removeRoom(code);
        }
      }
    }, CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref();
  }
}
