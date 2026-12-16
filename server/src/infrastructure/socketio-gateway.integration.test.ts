import { io as connect, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  ClientToServerEvents,
  ErrorCode,
  Result,
  RoomView,
  ServerToClientEvents,
} from '@scrum-poker/shared';
import { startServer, type RunningServer } from '../server';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

type Probe = {
  socket: ClientSocket;
  states: RoomView[];
  errors: ErrorCode[];
  frames: string[];
};

let server: RunningServer;
let probes: Probe[] = [];

beforeEach(async () => {
  server = await startServer({ port: 0 });
  probes = [];
});

afterEach(async () => {
  for (const p of probes) p.socket.disconnect();
  await server.close();
});

async function until(check: () => boolean, label = 'condition', timeoutMs = 2000): Promise<void> {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

async function open(): Promise<Probe> {
  const socket: ClientSocket = connect(`http://localhost:${server.port}`, {
    transports: ['websocket'],
    forceNew: true,
  });
  const probe: Probe = { socket, states: [], errors: [], frames: [] };
  socket.on('room:state', (view) => {
    probe.states.push(view);
    probe.frames.push(JSON.stringify(view));
  });
  socket.on('room:error', (error) => probe.errors.push(error));
  probes.push(probe);
  await until(() => socket.connected, 'socket connect');
  return probe;
}

const last = (p: Probe): RoomView => p.states[p.states.length - 1]!;

function create(p: Probe, clientId: string, name: string): Promise<Result<{ code: string }>> {
  return new Promise((resolve) => p.socket.emit('room:create', { clientId, name }, resolve));
}

function join(p: Probe, code: string, clientId: string, name: string): Promise<Result<null>> {
  return new Promise((resolve) => p.socket.emit('room:join', { code, clientId, name }, resolve));
}

async function roomWithTwo() {
  const a = await open();
  const b = await open();
  const created = await create(a, 'a', 'Ana');
  if (!created.ok) throw new Error('create failed');
  const joined = await join(b, created.data.code, 'b', 'Bruno');
  expect(joined).toEqual({ ok: true, data: null });
  await until(() => last(a)?.participants.length === 2, 'both participants');
  return { a, b, code: created.data.code };
}

describe('socket.io gateway', () => {
  it('creator gets a code; second client joins; both receive room:state', async () => {
    const { a, b, code } = await roomWithTwo();
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    expect(last(a).participants.map((p) => p.name)).toEqual(['Ana', 'Bruno']);
    expect(last(b).participants.map((p) => p.name)).toEqual(['Ana', 'Bruno']);
  });

  it('SECRECY: before reveal, B never receives A vote value on the wire', async () => {
    const { a, b } = await roomWithTwo();
    a.socket.emit('vote:cast', { card: '13' });
    await until(() => last(b).participants.find((p) => p.name === 'Ana')?.hasVoted === true, 'A voted');
    expect(b.frames.join('')).not.toMatch(/"vote":"13"/);
    expect(b.frames.join('')).not.toMatch(/"myVote":"13"/);
    expect(last(a).myVote).toBe('13');

    a.socket.emit('vote:reveal');
    await until(() => last(b).revealed, 'reveal');
    expect(last(b).participants.find((p) => p.name === 'Ana')?.vote).toBe('13');
  });

  it('rejects an invalid card sent raw: room:error INVALID_CARD, state unchanged', async () => {
    const { a } = await roomWithTwo();
    a.socket.emit('vote:cast', { card: '4' as never });
    await until(() => a.errors.includes('INVALID_CARD'), 'INVALID_CARD');
    expect(last(a).myVote).toBeNull();
    expect(last(a).participants.every((p) => !p.hasVoted)).toBe(true);
  });

  it('vote:cast before joining yields room:error NOT_IN_ROOM', async () => {
    const lonely = await open();
    lonely.socket.emit('vote:cast', { card: '5' });
    lonely.socket.emit('vote:reveal');
    lonely.socket.emit('vote:reset');
    await until(() => lonely.errors.length === 3, 'three errors');
    expect(lonely.errors).toEqual(['NOT_IN_ROOM', 'NOT_IN_ROOM', 'NOT_IN_ROOM']);
  });

  it('malformed payloads get INVALID_PAYLOAD and the server keeps serving other clients', async () => {
    const bad = await open();
    const ack = (event: 'room:create' | 'room:join', payload: unknown): Promise<Result<unknown>> =>
      new Promise((resolve) => (bad.socket as Socket).emit(event, payload, resolve));
    for (const payload of [null, 7, 'x', {}, { clientId: 1, name: 'a' }, { clientId: 'a' }]) {
      expect(await ack('room:create', payload)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    }
    expect(await ack('room:join', { clientId: 'a', name: 'Ana' })).toEqual({ ok: false, error: 'INVALID_PAYLOAD' });
    // no ack function at all must not crash the server either
    (bad.socket as Socket).emit('room:create', null);
    (bad.socket as Socket).emit('vote:cast', null);
    await until(() => bad.errors.includes('INVALID_PAYLOAD'), 'INVALID_PAYLOAD room:error');

    const healthy = await open();
    expect((await create(healthy, 'h', 'Helena')).ok).toBe(true);
  });

  it('SECOND TAB: same clientId on two sockets; closing one keeps connected=true', async () => {
    const { a, b, code } = await roomWithTwo();
    const tab2 = await open();
    expect(await join(tab2, code, 'a', 'Ana')).toEqual({ ok: true, data: null });
    await until(() => last(tab2) !== undefined, 'tab2 state');
    expect(last(b).participants).toHaveLength(2);

    tab2.socket.disconnect();
    a.socket.emit('vote:cast', { card: '3' });
    await until(() => last(b).participants.find((p) => p.name === 'Ana')?.hasVoted === true, 'vote after tab close');
    expect(last(b).participants.find((p) => p.name === 'Ana')?.connected).toBe(true);
  });

  it('closing the only socket marks the participant disconnected for others; rejoin restores the vote', async () => {
    const { a, b, code } = await roomWithTwo();
    a.socket.emit('vote:cast', { card: '8' });
    await until(() => last(a).myVote === '8', 'own vote');
    a.socket.disconnect();
    await until(
      () => last(b).participants.find((p) => p.name === 'Ana')?.connected === false,
      'A shown disconnected',
    );
    expect(last(b).participants.find((p) => p.name === 'Ana')?.hasVoted).toBe(true);

    const back = await open();
    expect(await join(back, code, 'a', 'Ana')).toEqual({ ok: true, data: null });
    await until(() => last(back)?.myVote === '8', 'vote restored');
    await until(
      () => last(b).participants.find((p) => p.name === 'Ana')?.connected === true,
      'A shown connected again',
    );
  });

  it('room:leave removes the participant for everyone', async () => {
    const { a, b } = await roomWithTwo();
    a.socket.emit('room:leave');
    await until(() => last(b).participants.length === 1, 'A removed');
    expect(last(b).participants.map((p) => p.name)).toEqual(['Bruno']);
  });

  it('join on an unknown room acks ROOM_NOT_FOUND', async () => {
    const p = await open();
    expect(await join(p, 'ZZZZZZ', 'x', 'Xavier')).toEqual({ ok: false, error: 'ROOM_NOT_FOUND' });
  });

  it('REPLAY: ids seen in room:state never let someone read or act as another participant', async () => {
    const { a, b, code } = await roomWithTwo();
    a.socket.emit('vote:cast', { card: '13' });
    await until(() => last(b).participants.find((p) => p.name === 'Ana')?.hasVoted === true, 'Ana voted');

    const mallory = await open();
    await join(mallory, code, 'mallory', 'Mallory');
    await until(() => last(mallory)?.participants.length === 3, 'mallory sees 3');
    expect(JSON.stringify(last(mallory))).not.toContain('clientId');

    const seenIds = last(mallory).participants.map((p) => p.id);
    expect(seenIds).toHaveLength(3);
    for (const [i, id] of seenIds.entries()) {
      const attacker = await open();
      expect(await join(attacker, code, id, `Impostor${i}`)).toEqual({ ok: true, data: null });
      await until(() => last(attacker) !== undefined, 'attacker state');
      expect(last(attacker).myVote).toBeNull();
      expect(attacker.frames.join('')).not.toMatch(/"(my)?[vV]ote":"13"/);
    }
    expect(last(a).myVote).toBe('13');
  });

  it('switching identity on the same socket releases the previous participant', async () => {
    const { b, code } = await roomWithTwo();
    const m = await open();
    await join(m, code, 'm1', 'Mallory');
    await until(() => last(b).participants.length === 3, 'Mallory joined');
    await join(m, code, 'm2', 'Mallory2');
    await until(() => last(b).participants.some((p) => p.name === 'Mallory2'), 'Mallory2 joined');
    expect(last(b).participants.find((p) => p.name === 'Mallory')?.connected).toBe(false);
  });

  it('rate-limits room creation per socket with RATE_LIMITED', async () => {
    const p = await open();
    for (let i = 0; i < 5; i++) expect((await create(p, 'spam', `Spam${i}`)).ok).toBe(true);
    expect(await create(p, 'spam', 'Spam6')).toEqual({ ok: false, error: 'RATE_LIMITED' });
    const other = await open();
    expect((await create(other, 'fair', 'Fair')).ok).toBe(true);
  });

  it('drops a client that sends an oversized payload and keeps serving others', async () => {
    const big = await open();
    big.socket.emit('room:create', { clientId: 'big', name: 'x'.repeat(200_000) }, () => {});
    await until(() => !big.socket.connected, 'oversized client dropped');
    const healthy = await open();
    expect((await create(healthy, 'h', 'Helena')).ok).toBe(true);
  });
});
