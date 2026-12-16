import { describe, expect, it, vi } from 'vitest';
import { socket as realSocket } from '@/lib/socket';
import type { FakeSocket } from '@/testing/fake-socket';
import { createRoom } from './createRoom';

vi.mock('@/lib/socket', async () => {
  const { createFakeSocket } = await import('@/testing/fake-socket');
  return { socket: createFakeSocket() };
});

const socket = realSocket as unknown as FakeSocket;

describe('createRoom', () => {
  it('connects, emits room:create with the identity and resolves with the ack result', async () => {
    socket.emit.mockImplementation((_event, _payload, ack) => ack({ ok: true, data: { code: 'ABC234' } }));
    const result = await createRoom({ clientId: 'c1', name: 'Ana' });
    expect(socket.connect).toHaveBeenCalled();
    expect(socket.emit).toHaveBeenCalledWith(
      'room:create',
      { clientId: 'c1', name: 'Ana' },
      expect.any(Function),
    );
    expect(result).toEqual({ ok: true, data: { code: 'ABC234' } });
  });
});
