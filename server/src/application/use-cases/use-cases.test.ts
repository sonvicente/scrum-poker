import { describe, expect, it } from 'vitest';
import { createRoom as newRoom, GRACE_MS, ROOM_TTL_MS } from '../../domain/room';
import { MAX_ROOMS } from '../limits';
import { makeDeps } from '../testing/fakes';
import { castVote } from './cast-vote';
import { createRoom } from './create-room';
import { disconnectParticipant } from './disconnect-participant';
import { joinRoom } from './join-room';
import { leaveRoom } from './leave-room';
import { resetVotes } from './reset-votes';
import { revealVotes } from './reveal-votes';
import { sweep } from './sweep';

function setup(codes?: string[]) {
  const ctx = makeDeps(codes);
  const created = createRoom(ctx.deps, { clientId: 'a', name: 'Ana' });
  if (!created.ok) throw new Error('setup failed');
  ctx.notifier.changed.length = 0;
  return { ...ctx, code: created.data.code };
}

describe('createRoom', () => {
  it('returns a code, saves the room with the creator, and notifies once', () => {
    const { deps, notifier, rooms } = makeDeps();
    const result = createRoom(deps, { clientId: 'a', name: 'Ana' });
    expect(result).toEqual({ ok: true, data: { code: 'ABC234' } });
    expect(rooms.get('ABC234')?.participants.map((p) => p.name)).toEqual(['Ana']);
    expect(notifier.changed).toHaveLength(1);
  });

  it('retries when the generated code already exists', () => {
    const { deps } = makeDeps(['AAAAAA', 'AAAAAA', 'BBBBBB']);
    createRoom(deps, { clientId: 'a', name: 'Ana' });
    const second = createRoom(deps, { clientId: 'b', name: 'Bruno' });
    expect(second).toEqual({ ok: true, data: { code: 'BBBBBB' } });
  });

  it('refuses with SERVER_BUSY once MAX_ROOMS rooms exist', () => {
    const { deps, rooms, notifier } = makeDeps();
    for (let i = 0; i < MAX_ROOMS; i++) rooms.save(newRoom(`R${String(i).padStart(5, '0')}`, 0));
    expect(createRoom(deps, { clientId: 'a', name: 'Ana' })).toEqual({ ok: false, error: 'SERVER_BUSY' });
    expect(rooms.all()).toHaveLength(MAX_ROOMS);
    expect(notifier.changed).toHaveLength(0);
  });

  it('does not save a room when the name is invalid', () => {
    const { deps, rooms, notifier } = makeDeps();
    expect(createRoom(deps, { clientId: 'a', name: '   ' })).toEqual({ ok: false, error: 'INVALID_NAME' });
    expect(rooms.all()).toHaveLength(0);
    expect(notifier.changed).toHaveLength(0);
  });
});

describe('joinRoom', () => {
  it('joins an existing room and notifies', () => {
    const { deps, notifier, rooms, code } = setup();
    expect(joinRoom(deps, { code, clientId: 'b', name: 'Bruno' })).toEqual({ ok: true, data: null });
    expect(rooms.get(code)?.participants).toHaveLength(2);
    expect(notifier.changed).toHaveLength(1);
  });

  it('normalizes " ab3k9z " to AB3K9Z', () => {
    const { deps, rooms } = setup(['AB3K9Z']);
    expect(joinRoom(deps, { code: ' ab3k9z ', clientId: 'b', name: 'Bruno' }).ok).toBe(true);
    expect(rooms.get('AB3K9Z')?.participants).toHaveLength(2);
  });

  it('on an unknown code returns ROOM_NOT_FOUND and notifies nobody', () => {
    const { deps, notifier } = setup();
    expect(joinRoom(deps, { code: 'ZZZZZZ', clientId: 'b', name: 'Bruno' })).toEqual({
      ok: false,
      error: 'ROOM_NOT_FOUND',
    });
    expect(notifier.changed).toHaveLength(0);
  });

  it('propagates NAME_TAKEN without saving', () => {
    const { deps, notifier, code } = setup();
    expect(joinRoom(deps, { code, clientId: 'x', name: 'ana' })).toEqual({ ok: false, error: 'NAME_TAKEN' });
    expect(notifier.changed).toHaveLength(0);
  });
});

describe('voting use cases', () => {
  it('castVote stores the vote and notifies', () => {
    const { deps, notifier, rooms, code } = setup();
    expect(castVote(deps, { code, clientId: 'a', card: '5' })).toEqual({ ok: true, data: null });
    expect(rooms.get(code)?.participants[0]?.vote).toBe('5');
    expect(notifier.changed).toHaveLength(1);
  });

  it('castVote propagates VOTES_LOCKED without saving or notifying', () => {
    const { deps, notifier, rooms, code } = setup();
    revealVotes(deps, { code });
    notifier.changed.length = 0;
    expect(castVote(deps, { code, clientId: 'a', card: '5' })).toEqual({ ok: false, error: 'VOTES_LOCKED' });
    expect(rooms.get(code)?.participants[0]?.vote).toBeNull();
    expect(notifier.changed).toHaveLength(0);
  });

  it('castVote on an unknown room returns ROOM_NOT_FOUND', () => {
    const { deps } = setup();
    expect(castVote(deps, { code: 'ZZZZZZ', clientId: 'a', card: '5' })).toEqual({
      ok: false,
      error: 'ROOM_NOT_FOUND',
    });
  });

  it('revealVotes then resetVotes round-trips and notifies after each', () => {
    const { deps, notifier, rooms, code } = setup();
    castVote(deps, { code, clientId: 'a', card: '8' });
    notifier.changed.length = 0;
    revealVotes(deps, { code });
    expect(rooms.get(code)?.revealed).toBe(true);
    resetVotes(deps, { code });
    expect(rooms.get(code)?.revealed).toBe(false);
    expect(rooms.get(code)?.participants[0]?.vote).toBeNull();
    expect(notifier.changed).toHaveLength(2);
  });
});

describe('leave and disconnect', () => {
  it('leaveRoom removes the participant and notifies', () => {
    const { deps, notifier, rooms, code } = setup();
    leaveRoom(deps, { code, clientId: 'a' });
    expect(rooms.get(code)?.participants).toHaveLength(0);
    expect(notifier.changed).toHaveLength(1);
  });

  it('disconnectParticipant keeps the seat but marks disconnected', () => {
    const { deps, rooms, code } = setup();
    disconnectParticipant(deps, { code, clientId: 'a' });
    expect(rooms.get(code)?.participants[0]).toMatchObject({ name: 'Ana', connected: false });
  });

  it('both are no-ops on an unknown room', () => {
    const { deps, notifier } = setup();
    leaveRoom(deps, { code: 'ZZZZZZ', clientId: 'a' });
    disconnectParticipant(deps, { code: 'ZZZZZZ', clientId: 'a' });
    expect(notifier.changed).toHaveLength(0);
  });
});

describe('sweep', () => {
  it('removes a participant after advance(120000) and notifies the room', () => {
    const { deps, clock, notifier, rooms, code } = setup();
    joinRoom(deps, { code, clientId: 'b', name: 'Bruno' });
    disconnectParticipant(deps, { code, clientId: 'a' });
    notifier.changed.length = 0;
    clock.advance(GRACE_MS - 1);
    sweep(deps);
    expect(rooms.get(code)?.participants).toHaveLength(2);
    expect(notifier.changed).toHaveLength(0);
    clock.advance(1);
    sweep(deps);
    expect(rooms.get(code)?.participants.map((p) => p.name)).toEqual(['Bruno']);
    expect(notifier.changed).toHaveLength(1);
  });

  it('deletes a room after advance(7200000) with nobody connected', () => {
    const { deps, clock, rooms, code } = setup();
    disconnectParticipant(deps, { code, clientId: 'a' });
    clock.advance(ROOM_TTL_MS - 1);
    sweep(deps);
    expect(rooms.get(code)).toBeDefined();
    clock.advance(1);
    sweep(deps);
    expect(rooms.get(code)).toBeUndefined();
  });

  it('keeps a room that has a connected participant', () => {
    const { deps, clock, rooms, code } = setup();
    clock.advance(ROOM_TTL_MS * 2);
    sweep(deps);
    expect(rooms.get(code)).toBeDefined();
  });
});
