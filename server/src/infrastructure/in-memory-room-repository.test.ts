import { describe, expect, it } from 'vitest';
import { createRoom } from '../domain/room';
import { InMemoryRoomRepository } from './in-memory-room-repository';

describe('InMemoryRoomRepository', () => {
  it('saves, gets, lists and deletes rooms by code', () => {
    const repo = new InMemoryRoomRepository();
    const room = createRoom('ABC234', 0);
    repo.save(room);
    expect(repo.get('ABC234')).toBe(room);
    expect(repo.all()).toEqual([room]);
    repo.delete('ABC234');
    expect(repo.get('ABC234')).toBeUndefined();
  });
});
