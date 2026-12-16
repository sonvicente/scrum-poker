import type { Result } from '@scrum-poker/shared';
import { socket } from '@/lib/socket';

// Socket.IO buffers the emit until the connection opens, so no manual wait is needed.
export function createRoom(identity: { clientId: string; name: string }): Promise<Result<{ code: string }>> {
  return new Promise((resolve) => {
    if (!socket.connected) socket.connect();
    socket.emit('room:create', identity, resolve);
  });
}
