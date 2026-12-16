import type { Room } from '../domain/room';
import type { RoomRepository } from '../application/ports';

export class InMemoryRoomRepository implements RoomRepository {
  private rooms = new Map<string, Room>();
  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }
  save(room: Room): void {
    this.rooms.set(room.code, room);
  }
  delete(code: string): void {
    this.rooms.delete(code);
  }
  all(): Room[] {
    return [...this.rooms.values()];
  }
}
