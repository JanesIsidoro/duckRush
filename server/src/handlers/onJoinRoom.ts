import type { WebSocket } from 'ws';
import type { ClientMessage } from '@duckrush/shared';
import type { RoomManager } from '../rooms/RoomManager';
import type { ConnectionContext } from './types';
import { sanitizeCosmetics, sanitizeName } from './types';

export function onJoinRoom(
  ws: WebSocket,
  ctx: ConnectionContext,
  msg: Extract<ClientMessage, { type: 'joinRoom' }>,
  roomManager: RoomManager,
) {
  if (ctx.roomCode) return;

  const room = roomManager.getRoom(msg.code);
  if (!room) {
    ws.send(JSON.stringify({ type: 'errorMsg', code: 'NOT_FOUND', message: 'Room not found.' }));
    return;
  }

  const result = room.addPlayer(ws, sanitizeName(msg.name), sanitizeCosmetics(msg));
  if ('error' in result) {
    ws.send(JSON.stringify({ type: 'errorMsg', code: 'JOIN_FAILED', message: result.error }));
    return;
  }

  ctx.playerId = result.id;
  ctx.roomCode = room.code;

  ws.send(
    JSON.stringify({ type: 'joined', playerId: result.id, room: room.toSnapshot() }),
  );
  room.broadcastRoomUpdate();
}
