import type { Server, Socket } from 'socket.io';
import {
  castPayloadSchema,
  createPayloadSchema,
  joinPayloadSchema,
  type ClientToServerEvents,
  type ErrorCode,
  type Result,
  type ServerToClientEvents,
} from '@scrum-poker/shared';
import { CREATE_LIMIT, CREATE_WINDOW_MS } from '../application/limits';
import type { Deps, Notifier } from '../application/ports';
import { buildRoomView } from '../application/room-view';
import { castVote } from '../application/use-cases/cast-vote';
import { createRoom } from '../application/use-cases/create-room';
import { disconnectParticipant } from '../application/use-cases/disconnect-participant';
import { joinRoom } from '../application/use-cases/join-room';
import { leaveRoom } from '../application/use-cases/leave-room';
import { resetVotes } from '../application/use-cases/reset-votes';
import { revealVotes } from '../application/use-cases/reveal-votes';
import type { Room } from '../domain/room';

export type SocketData = { code?: string; clientId?: string };
export type GatewayServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type GatewaySocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

// Sends each socket of the room its own, already redacted, view.
export class SocketIoNotifier implements Notifier {
  constructor(private io: GatewayServer) {}

  roomChanged(room: Room): void {
    const ids = this.io.sockets.adapter.rooms.get(room.code);
    if (!ids) return;
    for (const id of ids) {
      const socket = this.io.sockets.sockets.get(id);
      const clientId = socket?.data.clientId;
      if (socket && clientId) socket.emit('room:state', buildRoomView(room, clientId));
    }
  }
}

function reply<T>(ack: unknown, result: Result<T>): void {
  if (typeof ack === 'function') ack(result);
}

export function registerHandlers(io: GatewayServer, deps: Deps): void {
  // Per-socket sliding window for room creation (each room lives for hours after it empties).
  const createLog = new Map<string, number[]>();
  const allowCreate = (socketId: string): boolean => {
    const now = deps.clock.now();
    const recent = (createLog.get(socketId) ?? []).filter((t) => now - t < CREATE_WINDOW_MS);
    if (recent.length >= CREATE_LIMIT) {
      createLog.set(socketId, recent);
      return false;
    }
    createLog.set(socketId, [...recent, now]);
    return true;
  };

  const otherSocketOfSameClient = (socket: GatewaySocket, code: string, clientId: string): boolean => {
    for (const id of io.sockets.adapter.rooms.get(code) ?? []) {
      if (id !== socket.id && io.sockets.sockets.get(id)?.data.clientId === clientId) return true;
    }
    return false;
  };

  // Called when this socket stops representing its participant (disconnect or switching rooms).
  const depart = (socket: GatewaySocket): void => {
    const { code, clientId } = socket.data;
    if (!code || !clientId) return;
    socket.leave(code);
    socket.data = {};
    if (!otherSocketOfSameClient(socket, code, clientId)) disconnectParticipant(deps, { code, clientId });
  };

  const attach = (socket: GatewaySocket, code: string, clientId: string): void => {
    // A socket represents exactly one participant: release the previous one on any switch.
    if (socket.data.code && (socket.data.code !== code || socket.data.clientId !== clientId)) depart(socket);
    socket.data = { code, clientId };
    socket.join(code);
    const room = deps.rooms.get(code);
    if (room) socket.emit('room:state', buildRoomView(room, clientId));
  };

  const fail = (socket: GatewaySocket, error: ErrorCode): void => {
    socket.emit('room:error', error);
  };

  io.on('connection', (socket: GatewaySocket) => {
    socket.on('room:create', (payload, ack) => {
      const parsed = createPayloadSchema.safeParse(payload);
      if (!parsed.success) return reply(ack, { ok: false, error: 'INVALID_PAYLOAD' });
      if (!allowCreate(socket.id)) return reply(ack, { ok: false, error: 'RATE_LIMITED' });
      const result = createRoom(deps, parsed.data);
      if (result.ok) attach(socket, result.data.code, parsed.data.clientId);
      reply(ack, result);
    });

    socket.on('room:join', (payload, ack) => {
      const parsed = joinPayloadSchema.safeParse(payload);
      if (!parsed.success) return reply(ack, { ok: false, error: 'INVALID_PAYLOAD' });
      const result = joinRoom(deps, parsed.data);
      if (result.ok) attach(socket, parsed.data.code.trim().toUpperCase(), parsed.data.clientId);
      reply(ack, result);
    });

    socket.on('vote:cast', (payload) => {
      const parsed = castPayloadSchema.safeParse(payload);
      if (!parsed.success) return fail(socket, 'INVALID_PAYLOAD');
      const { code, clientId } = socket.data;
      if (!code || !clientId) return fail(socket, 'NOT_IN_ROOM');
      const result = castVote(deps, { code, clientId, card: parsed.data.card });
      if (!result.ok) fail(socket, result.error);
    });

    socket.on('vote:reveal', () => {
      const { code } = socket.data;
      if (!code) return fail(socket, 'NOT_IN_ROOM');
      revealVotes(deps, { code });
    });

    socket.on('vote:reset', () => {
      const { code } = socket.data;
      if (!code) return fail(socket, 'NOT_IN_ROOM');
      resetVotes(deps, { code });
    });

    socket.on('room:leave', () => {
      const { code, clientId } = socket.data;
      if (!code || !clientId) return;
      socket.leave(code);
      socket.data = {};
      leaveRoom(deps, { code, clientId });
    });

    socket.on('disconnect', () => {
      createLog.delete(socket.id);
      depart(socket);
    });
  });
}
