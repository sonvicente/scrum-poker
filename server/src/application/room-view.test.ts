import { describe, expect, it } from 'vitest';
import type { Card } from '@scrum-poker/shared';
import type { Room } from '../domain/room';
import { buildRoomView } from './room-view';

function roomWithVotes(votes: Record<string, Card | null>, revealed = false): Room {
  return {
    code: 'ABC234',
    revealed,
    emptySince: null,
    participants: Object.entries(votes).map(([clientId, vote]) => ({
      clientId,
      name: clientId.toUpperCase(),
      connected: true,
      vote,
      disconnectedAt: null,
    })),
  };
}

describe('buildRoomView', () => {
  it('before reveal: other participants have vote null and hasVoted true', () => {
    const view = buildRoomView(roomWithVotes({ a: '8', b: '13', c: null }), 'a');
    const b = view.participants.find((p) => p.name === 'B');
    expect(b).toMatchObject({ hasVoted: true, vote: null });
    expect(view.participants.find((p) => p.name === 'C')).toMatchObject({ hasVoted: false, vote: null });
  });

  it('before reveal: myVote is the viewer own card, others never appear anywhere in the object', () => {
    const view = buildRoomView(roomWithVotes({ a: '8', b: '13' }), 'a');
    expect(view.myVote).toBe('8');
    // Structural check: public ids are random hex and may contain "13" by chance, so
    // searching for the bare substring would be flaky.
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/"vote":"13"/);
    expect(json).not.toMatch(/"myVote":"13"/);
  });

  it('even the own vote is not duplicated into the participant entry before reveal', () => {
    const view = buildRoomView(roomWithVotes({ a: '8', b: '13' }), 'a');
    expect(view.participants.find((p) => p.name === 'A')).toMatchObject({ hasVoted: true, vote: null });
  });

  it('after reveal: every vote is exposed and myVote still matches', () => {
    const view = buildRoomView(roomWithVotes({ a: '8', b: '13' }, true), 'a');
    expect(view.revealed).toBe(true);
    expect(view.participants.map((p) => p.vote)).toEqual(['8', '13']);
    expect(view.myVote).toBe('8');
  });

  it('viewer not in the room gets myVote null', () => {
    expect(buildRoomView(roomWithVotes({ a: '8' }), 'stranger').myVote).toBeNull();
  });

  it('exposes connected flag, code and keeps participant order', () => {
    const room = roomWithVotes({ a: null, b: null, c: null });
    room.participants[1] = { ...room.participants[1]!, connected: false };
    const view = buildRoomView(room, 'a');
    expect(view.code).toBe('ABC234');
    expect(view.participants.map((p) => [p.name, p.connected])).toEqual([
      ['A', true],
      ['B', false],
      ['C', true],
    ]);
  });

  it('never exposes a clientId: participants get an opaque public id and an isMe flag', () => {
    const room: Room = {
      code: 'ABC234',
      revealed: false,
      emptySince: null,
      participants: [
        { clientId: 'secret-a', name: 'Ana', connected: true, vote: '8', disconnectedAt: null },
        { clientId: 'secret-b', name: 'Bruno', connected: true, vote: '13', disconnectedAt: null },
      ],
    };
    const view = buildRoomView(room, 'secret-a');
    const json = JSON.stringify(view);
    expect(json).not.toContain('secret-a');
    expect(json).not.toContain('secret-b');
    expect(json).not.toContain('clientId');
    expect(view.participants.map((p) => p.isMe)).toEqual([true, false]);
    expect(new Set(view.participants.map((p) => p.id)).size).toBe(2);
  });

  it('public ids do not depend on who is looking, and differ between rooms', () => {
    const base: Room = roomWithVotes({ a: null, b: null });
    const seenByA = buildRoomView(base, 'a').participants.map((p) => p.id);
    const seenByB = buildRoomView(base, 'b').participants.map((p) => p.id);
    expect(seenByA).toEqual(seenByB);
    const other = buildRoomView({ ...base, code: 'ZZZ999' }, 'a').participants.map((p) => p.id);
    expect(other).not.toEqual(seenByA);
  });
});
