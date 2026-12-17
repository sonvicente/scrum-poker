import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { ErrorCode, Result, RoomView } from '@scrum-poker/shared';
import { ERROR_MESSAGES } from '@/lib/error-messages';
import { socket } from '@/lib/socket';

type Identity = { clientId: string; name: string };

type RoomState = {
  status: 'connecting' | 'joined' | 'error';
  view: RoomView | null;
  error: ErrorCode | null;
  leave: () => void;
};

const RoomContext = createContext<RoomState | null>(null);

export function RoomProvider({
  code,
  identity,
  children,
}: {
  code: string;
  identity: Identity;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<RoomState['status']>('connecting');
  const [view, setView] = useState<RoomView | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const { clientId, name } = identity;

  useEffect(() => {
    setStatus('connecting');
    setError(null);

    const join = () => {
      socket.emit('room:join', { code, clientId, name }, (result: Result<null>) => {
        if (result.ok) {
          setStatus('joined');
          setError(null);
        } else {
          setStatus('error');
          setError(result.error);
        }
      });
    };
    const onState = (next: RoomView) => setView(next);
    const onError = (code: ErrorCode) => toast.error(ERROR_MESSAGES[code]);

    socket.on('connect', join);
    socket.on('room:state', onState);
    socket.on('room:error', onError);
    if (socket.connected) join();
    else socket.connect(code);

    return () => {
      socket.off('connect', join);
      socket.off('room:state', onState);
      socket.off('room:error', onError);
      socket.disconnect();
    };
  }, [code, clientId, name]);

  const leave = useCallback(() => {
    socket.emit('room:leave');
    socket.disconnect();
  }, []);

  const value = useMemo(() => ({ status, view, error, leave }), [status, view, error, leave]);
  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoomState(): RoomState {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error('useRoomState must be used inside a RoomProvider');
  return ctx;
}
