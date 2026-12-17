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

// Wire format over a plain WebSocket (one JSON text frame per message).
// Requests that need an answer carry a numeric `id`; the server replies with an `ack` frame.
export type ClientMessage =
  | { t: 'room:create'; id: number; payload: { clientId: string; name: string } }
  | { t: 'room:join'; id: number; payload: { code: string; clientId: string; name: string } }
  | { t: 'vote:cast'; payload: { card: Card } }
  | { t: 'vote:reveal' }
  | { t: 'vote:reset' }
  | { t: 'room:leave' };

export type ServerMessage =
  | { t: 'room:state'; view: RoomView }
  | { t: 'room:error'; error: ErrorCode }
  | { t: 'ack'; id: number; result: Result<unknown> };
