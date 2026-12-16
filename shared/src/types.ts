import type { Card } from './deck';

export type ErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'NAME_TAKEN'
  | 'ROOM_FULL'
  | 'INVALID_NAME'
  | 'INVALID_CARD'
  | 'NOT_IN_ROOM'
  | 'VOTES_LOCKED'
  | 'INVALID_PAYLOAD'
  | 'SERVER_BUSY'
  | 'RATE_LIMITED';

export type Result<T> = { ok: true; data: T } | { ok: false; error: ErrorCode };

// `id` is an opaque public identifier. The secret `clientId` never leaves the server.
export type ParticipantView = {
  id: string;
  isMe: boolean;
  name: string;
  connected: boolean;
  hasVoted: boolean;
  vote: Card | null;
};

export type RoomView = {
  code: string;
  revealed: boolean;
  participants: ParticipantView[];
  myVote: Card | null;
};
