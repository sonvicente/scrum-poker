import { describe, expect, it } from 'vitest';
import {
  createRoom,
  hasConnected,
  join,
  leave,
  markDisconnected,
  MAX_PARTICIPANTS,
  type Room,
} from './room';

const NOW = 1_000_000;

function mustJoin(room: Room, clientId: string, name: string, now = NOW): Room {
  const result = join(room, { clientId, name }, now);
  if (!result.ok) throw new Error(`join failed: ${result.error}`);
  return result.value;
}

function roomWith(...names: string[]): Room {
  return names.reduce((room, name) => mustJoin(room, name.toLowerCase(), name), createRoom('ABC234', NOW));
}

describe('join', () => {
  it('adds a new participant, connected, no vote', () => {
    const room = mustJoin(createRoom('ABC234', NOW), 'a', 'Ana');
    expect(room.participants).toEqual([
      { clientId: 'a', name: 'Ana', connected: true, vote: null, disconnectedAt: null },
    ]);
  });

  it('trims the name', () => {
    expect(mustJoin(createRoom('ABC234', NOW), 'a', '  Ana ').participants[0]?.name).toBe('Ana');
  });

  it('rejects empty or whitespace-only name', () => {
    const empty = createRoom('ABC234', NOW);
    expect(join(empty, { clientId: 'a', name: '' }, NOW)).toEqual({ ok: false, error: 'INVALID_NAME' });
    expect(join(empty, { clientId: 'a', name: '   ' }, NOW)).toEqual({ ok: false, error: 'INVALID_NAME' });
  });

  it('rejects a name longer than 30 but accepts exactly 30', () => {
    const empty = createRoom('ABC234', NOW);
    expect(join(empty, { clientId: 'a', name: 'x'.repeat(31) }, NOW)).toEqual({ ok: false, error: 'INVALID_NAME' });
    expect(join(empty, { clientId: 'a', name: 'x'.repeat(30) }, NOW).ok).toBe(true);
  });

  it('rejects a duplicate name from another clientId, ignoring case', () => {
    const room = roomWith('Ana');
    expect(join(room, { clientId: 'other', name: 'ana' }, NOW)).toEqual({ ok: false, error: 'NAME_TAKEN' });
  });

  it('same clientId rejoining reconnects and keeps the vote', () => {
    const room = mustJoin(createRoom('ABC234', NOW), 'a', 'Ana');
    const voted: Room = { ...room, participants: [{ ...room.participants[0]!, vote: '5' }] };
    const dropped = markDisconnected(voted, 'a', NOW + 10);
    const back = mustJoin(dropped, 'a', 'Ana', NOW + 20);
    expect(back.participants[0]).toMatchObject({ connected: true, vote: '5', disconnectedAt: null });
    expect(back.participants).toHaveLength(1);
  });

  it('rejects the 21st participant with ROOM_FULL but lets an existing clientId rejoin', () => {
    let room = createRoom('ABC234', NOW);
    for (let i = 0; i < MAX_PARTICIPANTS; i++) room = mustJoin(room, `id${i}`, `Pessoa ${i}`);
    expect(join(room, { clientId: 'late', name: 'Atrasado' }, NOW)).toEqual({ ok: false, error: 'ROOM_FULL' });
    expect(join(room, { clientId: 'id0', name: 'Pessoa 0' }, NOW).ok).toBe(true);
  });
});

describe('markDisconnected', () => {
  it('sets connected=false and disconnectedAt=now, keeps vote', () => {
    const room = mustJoin(createRoom('ABC234', NOW), 'a', 'Ana');
    const voted: Room = { ...room, participants: [{ ...room.participants[0]!, vote: '8' }] };
    const dropped = markDisconnected(voted, 'a', NOW + 5);
    expect(dropped.participants[0]).toMatchObject({ connected: false, disconnectedAt: NOW + 5, vote: '8' });
  });

  it('does not mutate the original room', () => {
    const room = roomWith('Ana');
    markDisconnected(room, 'ana', NOW + 1);
    expect(room.participants[0]?.connected).toBe(true);
  });
});

describe('leave', () => {
  it('removes the participant and their vote immediately', () => {
    const room = roomWith('Ana', 'Bruno');
    const after = leave(room, 'ana', NOW + 1);
    expect(after.participants.map((p) => p.name)).toEqual(['Bruno']);
  });
});

describe('emptySince', () => {
  it('is set when the last connected participant disconnects and cleared on rejoin', () => {
    const room = roomWith('Ana');
    expect(room.emptySince).toBeNull();
    expect(hasConnected(room)).toBe(true);
    const dropped = markDisconnected(room, 'ana', NOW + 50);
    expect(dropped.emptySince).toBe(NOW + 50);
    expect(hasConnected(dropped)).toBe(false);
    const back = mustJoin(dropped, 'ana', 'Ana', NOW + 60);
    expect(back.emptySince).toBeNull();
  });

  it('stays null while someone else is still connected', () => {
    const room = roomWith('Ana', 'Bruno');
    expect(markDisconnected(room, 'ana', NOW + 1).emptySince).toBeNull();
  });

  it('is set when the last participant leaves', () => {
    expect(leave(roomWith('Ana'), 'ana', NOW + 7).emptySince).toBe(NOW + 7);
  });
});
