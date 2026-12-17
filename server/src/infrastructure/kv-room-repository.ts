import type { Room } from '../domain/room';
import type { RoomRepository } from '../application/ports';

// A Durable Object owns exactly one room, so this repository holds at most one entry.
// Writes go to the object's SQLite-backed storage (synchronous), so state survives eviction.
export class KvRoomRepository implements RoomRepository {
  constructor(private kv: SyncKvStorage) {}

  get(code: string): Room | undefined {
    const room = this.kv.get<Room>('room');
    return room && room.code === code ? room : undefined;
  }
  save(room: Room): void {
    this.kv.put('room', room);
  }
  delete(_code: string): void {
    this.kv.delete('room');
  }
  all(): Room[] {
    const room = this.kv.get<Room>('room');
    return room ? [room] : [];
  }
}
