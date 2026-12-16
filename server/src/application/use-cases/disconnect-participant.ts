import { markDisconnected } from '../../domain/room';
import type { Deps } from '../ports';

export function disconnectParticipant(deps: Deps, input: { code: string; clientId: string }): void {
  const room = deps.rooms.get(input.code);
  if (!room) return;
  const next = markDisconnected(room, input.clientId, deps.clock.now());
  deps.rooms.save(next);
  deps.notifier.roomChanged(next);
}
