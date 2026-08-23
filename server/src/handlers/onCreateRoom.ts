import type { WebSocket } from 'ws';
import type { ClientMessage } from '@duckrush/shared';
import type { RoomManager } from '../rooms/RoomManager';
import type { ConnectionContext } from './types';
import { sanitizeCosmetics, sanitizeName } from './types';
import { makeQrDataUrl } from '../qr';

export async function onCreateRoom(
  ws: WebSocket,
  ctx: ConnectionContext,
  msg: Extract<ClientMessage, { type: 'createRoom' }>,
  roomManager: RoomManager,
) {
  if (ctx.roomCode) return; // already in a room on this connection

  const room = roomManager.createRoom(ws, sanitizeName(msg.name), sanitizeCosmetics(msg));
  ctx.playerId = room.hostPlayerId;
  ctx.roomCode = room.code;

  const joinUrl = `${ctx.baseUrl}/join/${room.code}`;
  const qrDataUrl = await makeQrDataUrl(joinUrl);

  ws.send(
    JSON.stringify({
      type: 'joined',
      playerId: room.hostPlayerId,
      room: room.toSnapshot(),
      qrDataUrl,
    }),
  );
}
