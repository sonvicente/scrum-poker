import { isRoomExpired, removeExpiredParticipants } from '../../domain/room';
import type { Deps } from '../ports';

export function sweep(deps: Deps): void {
  const now = deps.clock.now();
  for (const room of deps.rooms.all()) {
    if (isRoomExpired(room, now)) {
      deps.rooms.delete(room.code);
      continue;
    }
    const next = removeExpiredParticipants(room, now);
    if (next !== room) {
      deps.rooms.save(next);
      deps.notifier.roomChanged(next);
    }
  }
}
