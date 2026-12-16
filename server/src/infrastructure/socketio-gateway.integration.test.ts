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
    await until(() => last(b).participants.find((p) => p.clientId === 'a')?.hasVoted === true, 'A voted');
    expect(b.frames.join('')).not.toMatch(/"vote":"13"/);
    expect(b.frames.join('')).not.toContain('13');
    expect(last(a).myVote).toBe('13');

    a.socket.emit('vote:reveal');
    await until(() => last(b).revealed, 'reveal');
    expect(last(b).participants.find((p) => p.clientId === 'a')?.vote).toBe('13');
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
    await until(() => last(b).participants.find((p) => p.clientId === 'a')?.hasVoted === true, 'vote after tab close');
    expect(last(b).participants.find((p) => p.clientId === 'a')?.connected).toBe(true);
  });

  it('closing the only socket marks the participant disconnected for others; rejoin restores the vote', async () => {
    const { a, b, code } = await roomWithTwo();
    a.socket.emit('vote:cast', { card: '8' });
    await until(() => last(a).myVote === '8', 'own vote');
    a.socket.disconnect();
    await until(
      () => last(b).participants.find((p) => p.clientId === 'a')?.connected === false,
      'A shown disconnected',
    );
    expect(last(b).participants.find((p) => p.clientId === 'a')?.hasVoted).toBe(true);

    const back = await open();
    expect(await join(back, code, 'a', 'Ana')).toEqual({ ok: true, data: null });
    await until(() => last(back)?.myVote === '8', 'vote restored');
    await until(
      () => last(b).participants.find((p) => p.clientId === 'a')?.connected === true,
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
});
