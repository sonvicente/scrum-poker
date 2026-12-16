import type { Result } from '@scrum-poker/shared';
import { castVote as vote } from '../../domain/room';
import type { Deps } from '../ports';

export function castVote(
  deps: Deps,
  input: { code: string; clientId: string; card: unknown },
): Result<null> {
  const room = deps.rooms.get(input.code);
  if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
  const next = vote(room, input.clientId, input.card, deps.clock.now());
  if (!next.ok) return next;
  deps.rooms.save(next.value);
  deps.notifier.roomChanged(next.value);
  return { ok: true, data: null };
}
