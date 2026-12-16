import type { Result } from '@scrum-poker/shared';
import { createRoom as newRoom, join } from '../../domain/room';
import { MAX_ROOMS } from '../limits';
import type { Deps } from '../ports';

const MAX_CODE_ATTEMPTS = 20;

export function createRoom(
  deps: Deps,
  input: { clientId: string; name: string },
): Result<{ code: string }> {
  if (deps.rooms.all().length >= MAX_ROOMS) return { ok: false, error: 'SERVER_BUSY' };
  let code = deps.codes.next();
  for (let i = 0; i < MAX_CODE_ATTEMPTS && deps.rooms.get(code); i++) code = deps.codes.next();
  if (deps.rooms.get(code)) throw new Error('could not allocate a free room code');

  const now = deps.clock.now();
  const joined = join(newRoom(code, now), input, now);
  if (!joined.ok) return joined;
  deps.rooms.save(joined.value);
  deps.notifier.roomChanged(joined.value);
  return { ok: true, data: { code } };
}
