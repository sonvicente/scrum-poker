import { leave } from '../../domain/room';
import type { Deps } from '../ports';

export function leaveRoom(deps: Deps, input: { code: string; clientId: string }): void {
  const room = deps.rooms.get(input.code);
  if (!room) return;
  const next = leave(room, input.clientId, deps.clock.now());
  deps.rooms.save(next);
  deps.notifier.roomChanged(next);
}
