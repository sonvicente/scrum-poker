import { useMemo } from 'react';
import type { Card } from '@scrum-poker/shared';
import { socket } from '@/lib/socket';

export function useVotingActions(): { cast: (card: Card) => void; reveal: () => void; reset: () => void } {
  return useMemo(
    () => ({
      cast: (card: Card) => socket.emit('vote:cast', { card }),
      reveal: () => socket.emit('vote:reveal'),
      reset: () => socket.emit('vote:reset'),
    }),
    [],
  );
}
