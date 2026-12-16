import type { Result } from '@scrum-poker/shared';
import { reset } from '../../domain/room';
import type { Deps } from '../ports';

export function resetVotes(deps: Deps, input: { code: string }): Result<null> {
  const room = deps.rooms.get(input.code);
  if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
  const next = reset(room);
  deps.rooms.save(next);
  deps.notifier.roomChanged(next);
  return { ok: true, data: null };
}
