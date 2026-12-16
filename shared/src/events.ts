import type { Card } from './deck';
import type { ErrorCode, Result, RoomView } from './types';

export interface ClientToServerEvents {
  'room:create': (
    payload: { clientId: string; name: string },
    ack: (result: Result<{ code: string }>) => void,
  ) => void;
  'room:join': (
    payload: { code: string; clientId: string; name: string },
    ack: (result: Result<null>) => void,
  ) => void;
  'vote:cast': (payload: { card: Card }) => void;
  'vote:reveal': () => void;
  'vote:reset': () => void;
  'room:leave': () => void;
}

export interface ServerToClientEvents {
  'room:state': (view: RoomView) => void;
  'room:error': (error: ErrorCode) => void;
}
