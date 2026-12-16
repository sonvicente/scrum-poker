import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { socket as realSocket } from '@/lib/socket';
import type { FakeSocket } from '@/testing/fake-socket';
import { useVotingActions } from './useVotingActions';

vi.mock('@/lib/socket', async () => {
  const { createFakeSocket } = await import('@/testing/fake-socket');
  return { socket: createFakeSocket() };
});

const socket = realSocket as unknown as FakeSocket;

describe('useVotingActions', () => {
  it('emits vote:cast, vote:reveal and vote:reset', () => {
    const { result } = renderHook(() => useVotingActions());
    result.current.cast('8');
    result.current.reveal();
    result.current.reset();
    expect(socket.emit).toHaveBeenNthCalledWith(1, 'vote:cast', { card: '8' });
    expect(socket.emit).toHaveBeenNthCalledWith(2, 'vote:reveal');
    expect(socket.emit).toHaveBeenNthCalledWith(3, 'vote:reset');
  });
});
