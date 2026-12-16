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
    const b = view.participants.find((p) => p.clientId === 'b');
    expect(b).toMatchObject({ hasVoted: true, vote: null });
    expect(view.participants.find((p) => p.clientId === 'c')).toMatchObject({ hasVoted: false, vote: null });
  });

  it('before reveal: myVote is the viewer own card, others never appear anywhere in the object', () => {
    const view = buildRoomView(roomWithVotes({ a: '8', b: '13' }), 'a');
    expect(view.myVote).toBe('8');
    expect(JSON.stringify(view)).not.toContain('13');
  });

  it('even the own vote is not duplicated into the participant entry before reveal', () => {
    const view = buildRoomView(roomWithVotes({ a: '8', b: '13' }), 'a');
    expect(view.participants.find((p) => p.clientId === 'a')).toMatchObject({ hasVoted: true, vote: null });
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
    expect(view.participants.map((p) => [p.clientId, p.connected])).toEqual([
      ['a', true],
      ['b', false],
      ['c', true],
    ]);
  });
});
