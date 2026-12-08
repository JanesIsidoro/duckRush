import type { Server as HttpServer, IncomingMessage } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMessage } from '@duckrush/shared';
import { RoomManager } from './rooms/RoomManager';
import type { ConnectionContext } from './handlers/types';
import { onCreateRoom } from './handlers/onCreateRoom';
import { onJoinRoom } from './handlers/onJoinRoom';
import { onStartRace } from './handlers/onStartRace';
import { onPlayerReady } from './handlers/onPlayerReady';
import { onRaceUpdate, onFinish } from './handlers/onRaceState';
import { onResetRoom } from './handlers/onResetRoom';
import { logger } from './logger';

function resolveBaseUrl(req: IncomingMessage): string {
  // Explicit override, then Render's auto-injected public URL, then a
  // best-effort guess from proxy headers (works for local tunnels too).
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL;
  if (process.env.RENDER_EXTERNAL_URL) return process.env.RENDER_EXTERNAL_URL;
  const proto = (req.headers['x-forwarded-proto'] as string) || 'http';
  const host = req.headers.host || 'localhost';
  return `${proto}://${host}`;
}

export function attachWebSocketServer(httpServer: HttpServer): RoomManager {
  const roomManager = new RoomManager();
  roomManager.startCleanupSweep();

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
    const ctx: ConnectionContext = {
      playerId: null,
      roomCode: null,
      baseUrl: resolveBaseUrl(request),
    };

    ws.on('message', async (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      try {
        switch (msg.type) {
          case 'createRoom':
            await onCreateRoom(ws, ctx, roomManager);
            break;
          case 'joinRoom':
            onJoinRoom(ws, ctx, msg, roomManager);
            break;
          case 'setReady':
            onPlayerReady(ctx, msg, roomManager);
            break;
          case 'startRace':
            onStartRace(ctx, roomManager);
            break;
          case 'resetRoom':
            onResetRoom(ctx, roomManager);
            break;
          case 'raceUpdate':
            onRaceUpdate(ctx, msg, roomManager);
            break;
          case 'finish':
            onFinish(ctx, roomManager);
            break;
          case 'ping':
            ws.send(JSON.stringify({ type: 'pong' }));
            break;
        }
      } catch (err) {
        logger.error('message handling error', err);
      }
    });

    ws.on('close', () => {
      if (!ctx.roomCode || !ctx.playerId) return;
      const room = roomManager.getRoom(ctx.roomCode);
      if (!room) return;
      const hostLeft = room.removeConnection(ctx.playerId);
      if (hostLeft) roomManager.removeRoom(room.code);
    });
  });

  return roomManager;
}
