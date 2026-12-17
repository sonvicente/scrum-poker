import {
  GRACE_MS,
  isCard,
  MAX_PARTICIPANTS,
  nameSchema,
  ROOM_TTL_MS,
  type Card,
  type ErrorCode,
} from '@scrum-poker/shared';

export type Participant = {
  clientId: string;
  name: string;
  connected: boolean;
  vote: Card | null;
  disconnectedAt: number | null;
};

export type Room = {
  code: string;
  revealed: boolean;
  participants: Participant[];
  emptySince: number | null;
};

export type DomainResult<T> = { ok: true; value: T } | { ok: false; error: ErrorCode };

export const MAX_NAME = 30;
export { GRACE_MS, MAX_PARTICIPANTS, ROOM_TTL_MS };

export function hasConnected(room: Room): boolean {
  return room.participants.some((p) => p.connected);
}

// Invariant: emptySince is the moment the room lost its last connected participant,
// and null whenever someone is connected.
function withEmptiness(room: Room, now: number): Room {
  if (hasConnected(room)) return { ...room, emptySince: null };
  return { ...room, emptySince: room.emptySince ?? now };
}

export function createRoom(code: string, now: number): Room {
  return { code, revealed: false, participants: [], emptySince: now };
}

export function join(
  room: Room,
  who: { clientId: string; name: string },
  now: number,
): DomainResult<Room> {
  const parsed = nameSchema.safeParse(who.name);
  if (!parsed.success) return { ok: false, error: 'INVALID_NAME' };
  const name = parsed.data;

  const existing = room.participants.find((p) => p.clientId === who.clientId);
  if (existing) {
    const participants = room.participants.map((p) =>
      p.clientId === who.clientId ? { ...p, connected: true, disconnectedAt: null } : p,
    );
    return { ok: true, value: withEmptiness({ ...room, participants }, now) };
  }

  const taken = room.participants.some((p) => p.name.toLowerCase() === name.toLowerCase());
  if (taken) return { ok: false, error: 'NAME_TAKEN' };
  if (room.participants.length >= MAX_PARTICIPANTS) return { ok: false, error: 'ROOM_FULL' };

  const participant: Participant = {
    clientId: who.clientId,
    name,
    connected: true,
    vote: null,
    disconnectedAt: null,
  };
  return { ok: true, value: withEmptiness({ ...room, participants: [...room.participants, participant] }, now) };
}

export function markDisconnected(room: Room, clientId: string, now: number): Room {
  const participants = room.participants.map((p) =>
    p.clientId === clientId && p.connected ? { ...p, connected: false, disconnectedAt: now } : p,
  );
  return withEmptiness({ ...room, participants }, now);
}

export function leave(room: Room, clientId: string, now: number): Room {
  const participants = room.participants.filter((p) => p.clientId !== clientId);
  return withEmptiness({ ...room, participants }, now);
}

// Check order is pinned by tests: membership, then lock, then card validity.
export function castVote(
  room: Room,
  clientId: string,
  card: unknown,
  _now: number,
): DomainResult<Room> {
  if (!room.participants.some((p) => p.clientId === clientId)) return { ok: false, error: 'NOT_IN_ROOM' };
  if (room.revealed) return { ok: false, error: 'VOTES_LOCKED' };
  if (!isCard(card)) return { ok: false, error: 'INVALID_CARD' };
  const participants = room.participants.map((p) => (p.clientId === clientId ? { ...p, vote: card } : p));
  return { ok: true, value: { ...room, participants } };
}

export function reveal(room: Room): Room {
  return { ...room, revealed: true };
}

export function reset(room: Room): Room {
  return { ...room, revealed: false, participants: room.participants.map((p) => ({ ...p, vote: null })) };
}

export function removeExpiredParticipants(room: Room, now: number): Room {
  const participants = room.participants.filter(
    (p) => p.connected || p.disconnectedAt === null || now - p.disconnectedAt < GRACE_MS,
  );
  if (participants.length === room.participants.length) return room;
  return withEmptiness({ ...room, participants }, now);
}

export function isRoomExpired(room: Room, now: number): boolean {
  return room.emptySince !== null && now - room.emptySince >= ROOM_TTL_MS;
}
