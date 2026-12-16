import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomView } from '@scrum-poker/shared';
import { socket as realSocket } from '@/lib/socket';
import type { FakeSocket } from '@/testing/fake-socket';
import { RoomProvider, useRoomState } from './room';

vi.mock('@/lib/socket', async () => {
  const { createFakeSocket } = await import('@/testing/fake-socket');
  return { socket: createFakeSocket() };
});
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const socket = realSocket as unknown as FakeSocket;
const identity = { clientId: 'client-1', name: 'Ana' };

const view: RoomView = {
  code: 'ABC234',
  revealed: false,
  myVote: null,
  participants: [{ id: 'p1', isMe: true, name: 'Ana', connected: true, hasVoted: false, vote: null }],
};

function wrapper({ children }: { children: ReactNode }) {
  return (
    <RoomProvider code="ABC234" identity={identity}>
      {children}
    </RoomProvider>
  );
}

const lastJoinAck = () => {
  const calls = socket.emit.mock.calls.filter((c) => c[0] === 'room:join');
  return calls[calls.length - 1]![2] as (r: unknown) => void;
};

beforeEach(() => {
  vi.clearAllMocks();
  socket.connected = false;
});

describe('RoomProvider / useRoomState', () => {
  it('RoomProvider emits room:join on connect and useRoomState exposes the received state', () => {
    const { result } = renderHook(() => useRoomState(), { wrapper });
    expect(result.current.status).toBe('connecting');
    expect(socket.connect).toHaveBeenCalled();

    act(() => socket.trigger('connect'));
    expect(socket.emit).toHaveBeenCalledWith(
      'room:join',
      { code: 'ABC234', clientId: 'client-1', name: 'Ana' },
      expect.any(Function),
    );
    act(() => lastJoinAck()({ ok: true, data: null }));
    act(() => socket.trigger('room:state', view));
    expect(result.current.status).toBe('joined');
    expect(result.current.view).toEqual(view);
  });

  it('RoomProvider re-emits room:join when the socket reconnects', () => {
    renderHook(() => useRoomState(), { wrapper });
    act(() => socket.trigger('connect'));
    act(() => socket.trigger('connect'));
    expect(socket.emit.mock.calls.filter((c) => c[0] === 'room:join')).toHaveLength(2);
  });

  it('RoomProvider reports error ROOM_NOT_FOUND from the join ack', () => {
    const { result } = renderHook(() => useRoomState(), { wrapper });
    act(() => socket.trigger('connect'));
    act(() => lastJoinAck()({ ok: false, error: 'ROOM_NOT_FOUND' }));
    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe('ROOM_NOT_FOUND');
  });

  it('joins right away when the socket is already connected', () => {
    socket.connected = true;
    renderHook(() => useRoomState(), { wrapper });
    expect(socket.emit).toHaveBeenCalledWith('room:join', expect.any(Object), expect.any(Function));
  });

  it('useRoomState throws outside a RoomProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useRoomState())).toThrow(/RoomProvider/);
  });

  it('leave() emits room:leave and disconnects', () => {
    const { result } = renderHook(() => useRoomState(), { wrapper });
    act(() => result.current.leave());
    expect(socket.emit).toHaveBeenCalledWith('room:leave');
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it('removes its listeners and disconnects on unmount', () => {
    const { unmount } = renderHook(() => useRoomState(), { wrapper });
    unmount();
    expect(socket.disconnect).toHaveBeenCalled();
    expect(socket.listenerCount('room:state')).toBe(0);
    expect(socket.listenerCount('connect')).toBe(0);
  });

  it('shows a toast for a transient room:error', async () => {
    const { toast } = await import('sonner');
    renderHook(() => useRoomState(), { wrapper });
    act(() => socket.trigger('room:error', 'VOTES_LOCKED'));
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('revelados'));
  });
});
