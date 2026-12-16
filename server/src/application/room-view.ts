import { createHash } from 'node:crypto';
import type { ParticipantView, RoomView } from '@scrum-poker/shared';
import type { Room } from '../domain/room';

// One-way, per-room public id: lets the UI tell people apart without revealing the
// secret clientId (anyone holding a clientId can act as that participant).
function publicId(roomCode: string, clientId: string): string {
  return createHash('sha256').update(`${roomCode}:${clientId}`).digest('hex').slice(0, 16);
}

// The single place that decides what a person may see. Before the reveal, no vote
// value leaves the server except the viewer's own, and that one only as `myVote`.
export function buildRoomView(room: Room, viewerId: string): RoomView {
  const participants: ParticipantView[] = room.participants.map((p) => ({
    id: publicId(room.code, p.clientId),
    isMe: p.clientId === viewerId,
    name: p.name,
    connected: p.connected,
    hasVoted: p.vote !== null,
    vote: room.revealed ? p.vote : null,
  }));
  const me = room.participants.find((p) => p.clientId === viewerId);
  return { code: room.code, revealed: room.revealed, participants, myVote: me?.vote ?? null };
}
