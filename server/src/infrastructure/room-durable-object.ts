import { DurableObject } from 'cloudflare:workers';
import {
  castPayloadSchema,
  createPayloadSchema,
  joinPayloadSchema,
  type ClientMessage,
  type ErrorCode,
  type Result,
  type ServerMessage,
} from '@scrum-poker/shared';
import { MAX_PAYLOAD_BYTES } from '../application/limits';
import type { Deps } from '../application/ports';
import { buildRoomView } from '../application/room-view';
import { castVote } from '../application/use-cases/cast-vote';
import { createRoom } from '../application/use-cases/create-room';
import { disconnectParticipant } from '../application/use-cases/disconnect-participant';
import { joinRoom } from '../application/use-cases/join-room';
import { leaveRoom } from '../application/use-cases/leave-room';
import { resetVotes } from '../application/use-cases/reset-votes';
import { revealVotes } from '../application/use-cases/reveal-votes';
import { sweep } from '../application/use-cases/sweep';
import { GRACE_MS, ROOM_TTL_MS, type Room } from '../domain/room';
import { KvRoomRepository } from './kv-room-repository';
import { SystemClock } from './system-clock';

// What survives hibernation on each socket: which room it belongs to and, once joined, who it is.
type Attachment = { code: string; clientId?: string };

// One Durable Object per room, addressed by the room code. It holds the websockets of the
// room, applies the same use cases as before and sends each socket its own redacted view.
export class RoomObject extends DurableObject {
  private readonly deps: Deps;
  private currentCode = '';

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    this.deps = {
      rooms: new KvRoomRepository(ctx.storage.kv),
      clock: new SystemClock(),
      codes: { next: () => this.currentCode },
      notifier: { roomChanged: (room) => this.broadcast(room) },
    };
  }

  override async fetch(request: Request): Promise<Response> {
    const code = new URL(request.url).pathname.split('/').pop()?.toUpperCase() ?? '';
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string' || raw.length > MAX_PAYLOAD_BYTES) return ws.close(1009, 'message too big');
    const att = ws.deserializeAttachment() as Attachment | null;
    if (!att) return;
    this.currentCode = att.code;

    let message: ClientMessage;
    try {
      message = JSON.parse(raw) as ClientMessage;
    } catch {
      return this.fail(ws, 'INVALID_PAYLOAD');
    }

    switch (message?.t) {
      case 'room:create':
        return void this.ack(ws, message.id, this.handleCreate(ws, att, message.payload));
      case 'room:join':
        return void this.ack(ws, message.id, this.handleJoin(ws, att, message.payload));
      case 'vote:cast': {
        const parsed = castPayloadSchema.safeParse(message.payload);
        if (!parsed.success) return this.fail(ws, 'INVALID_PAYLOAD');
        if (!att.clientId) return this.fail(ws, 'NOT_IN_ROOM');
        const result = castVote(this.deps, { code: att.code, clientId: att.clientId, card: parsed.data.card });
        if (!result.ok) this.fail(ws, result.error);
        return;
      }
      case 'vote:reveal':
        if (!att.clientId) return this.fail(ws, 'NOT_IN_ROOM');
        revealVotes(this.deps, { code: att.code });
        return;
      case 'vote:reset':
        if (!att.clientId) return this.fail(ws, 'NOT_IN_ROOM');
        resetVotes(this.deps, { code: att.code });
        return;
      case 'room:leave': {
        if (!att.clientId) return;
        const clientId = att.clientId;
        ws.serializeAttachment({ code: att.code } satisfies Attachment);
        leaveRoom(this.deps, { code: att.code, clientId });
        await this.scheduleAlarm(att.code);
        return;
      }
      default:
        return this.fail(ws, 'INVALID_PAYLOAD');
    }
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    await this.depart(ws);
    try {
      ws.close(1000);
    } catch {
      // already closed
    }
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.depart(ws);
  }

  // Runs when a disconnected participant's grace period or the empty room's time to live ends.
  override async alarm(): Promise<void> {
    const code = (this.deps.rooms.all()[0] as Room | undefined)?.code;
    sweep(this.deps);
    if (!code) return;
    if (this.deps.rooms.get(code)) await this.scheduleAlarm(code);
    else await this.ctx.storage.deleteAll();
  }

  private handleCreate(ws: WebSocket, att: Attachment, payload: unknown): Result<{ code: string }> {
    const parsed = createPayloadSchema.safeParse(payload);
    if (!parsed.success) return { ok: false, error: 'INVALID_PAYLOAD' };
    if (att.clientId || this.deps.rooms.get(att.code)) return { ok: false, error: 'SERVER_BUSY' };
    const result = createRoom(this.deps, parsed.data);
    if (result.ok) this.attach(ws, att.code, parsed.data.clientId);
    return result;
  }

  private handleJoin(ws: WebSocket, att: Attachment, payload: unknown): Result<null> {
    const parsed = joinPayloadSchema.safeParse(payload);
    if (!parsed.success) return { ok: false, error: 'INVALID_PAYLOAD' };
    if (parsed.data.code.trim().toUpperCase() !== att.code) return { ok: false, error: 'ROOM_NOT_FOUND' };
    const result = joinRoom(this.deps, parsed.data);
    if (result.ok) this.attach(ws, att.code, parsed.data.clientId);
    return result;
  }

  private attach(ws: WebSocket, code: string, clientId: string): void {
    ws.serializeAttachment({ code, clientId } satisfies Attachment);
    const room = this.deps.rooms.get(code);
    if (room) this.send(ws, { t: 'room:state', view: buildRoomView(room, clientId) });
    void this.scheduleAlarm(code);
  }

  // A socket stopped representing its participant. Only mark them offline when no other
  // socket (another tab) still speaks for the same client.
  private async depart(ws: WebSocket): Promise<void> {
    const att = ws.deserializeAttachment() as Attachment | null;
    if (!att?.clientId) return;
    const stillThere = this.ctx
      .getWebSockets()
      .some((other) => other !== ws && (other.deserializeAttachment() as Attachment | null)?.clientId === att.clientId);
    if (!stillThere) {
      this.currentCode = att.code;
      disconnectParticipant(this.deps, { code: att.code, clientId: att.clientId });
      await this.scheduleAlarm(att.code);
    }
  }

  private broadcast(room: Room): void {
    for (const ws of this.ctx.getWebSockets()) {
      const clientId = (ws.deserializeAttachment() as Attachment | null)?.clientId;
      if (clientId) this.send(ws, { t: 'room:state', view: buildRoomView(room, clientId) });
    }
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // the socket is closing; its close handler cleans up
    }
  }

  private ack(ws: WebSocket, id: number, result: Result<unknown>): void {
    this.send(ws, { t: 'ack', id, result });
  }

  private fail(ws: WebSocket, error: ErrorCode): void {
    this.send(ws, { t: 'room:error', error });
  }

  // Wakes the object exactly when something is due: the earliest grace period or the room's expiry.
  private async scheduleAlarm(code: string): Promise<void> {
    const room = this.deps.rooms.get(code);
    if (!room) return;
    const due: number[] = [];
    if (room.emptySince !== null) due.push(room.emptySince + ROOM_TTL_MS);
    for (const p of room.participants) {
      if (!p.connected && p.disconnectedAt !== null) due.push(p.disconnectedAt + GRACE_MS);
    }
    if (due.length === 0) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.max(Math.min(...due), this.deps.clock.now() + 1));
  }
}
