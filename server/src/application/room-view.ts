import type { ParticipantView, RoomView } from '@scrum-poker/shared';
import type { Room } from '../domain/room';

// The single place that decides what a person may see. Before the reveal, no vote
// value leaves the server except the viewer's own, and that one only as `myVote`.
export function buildRoomView(room: Room, viewerId: string): RoomView {
  const participants: ParticipantView[] = room.participants.map((p) => ({
    clientId: p.clientId,
    name: p.name,
    connected: p.connected,
    hasVoted: p.vote !== null,
    vote: room.revealed ? p.vote : null,
  }));
  const me = room.participants.find((p) => p.clientId === viewerId);
  return { code: room.code, revealed: room.revealed, participants, myVote: me?.vote ?? null };
}
