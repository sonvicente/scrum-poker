import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@scrum-poker/shared';
import { SERVER_URL } from '@/config/env';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const options = { autoConnect: false } as const;

export const socket: AppSocket = SERVER_URL ? io(SERVER_URL, options) : io(options);
