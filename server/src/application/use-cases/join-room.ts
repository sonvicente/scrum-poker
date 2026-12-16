import type { Result } from '@scrum-poker/shared';
import { join } from '../../domain/room';
import type { Deps } from '../ports';

export function joinRoom(
  deps: Deps,
  input: { code: string; clientId: string; name: string },
): Result<null> {
  const code = input.code.trim().toUpperCase();
  const room = deps.rooms.get(code);
  if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
  const joined = join(room, input, deps.clock.now());
  if (!joined.ok) return joined;
  deps.rooms.save(joined.value);
  deps.notifier.roomChanged(joined.value);
  return { ok: true, data: null };
}
