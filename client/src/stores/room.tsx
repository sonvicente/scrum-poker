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
  /** False while the connection is down and the socket is retrying. */
  online: boolean;
  /** True for a few seconds right after the connection came back. */
  reconnected: boolean;
  leave: () => void;
};

const RECONNECTED_NOTICE_MS = 3000;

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
  const [online, setOnline] = useState(true);
  const [reconnected, setReconnected] = useState(false);
  const { clientId, name } = identity;

  useEffect(() => {
    setStatus('connecting');
    setError(null);
    setOnline(true);
    setReconnected(false);

    let joined = false;
    let wasOffline = false;
    let reconnectedTimer: ReturnType<typeof setTimeout> | undefined;

    const join = () => {
      socket.emit('room:join', { code, clientId, name }, (result: Result<null>) => {
        if (result.ok) {
          joined = true;
          setStatus('joined');
          setError(null);
          setOnline(true);
          if (wasOffline) {
            wasOffline = false;
            setReconnected(true);
            clearTimeout(reconnectedTimer);
            reconnectedTimer = setTimeout(() => setReconnected(false), RECONNECTED_NOTICE_MS);
          }
        } else {
          setStatus('error');
          setError(result.error);
        }
      });
    };
    const onState = (next: RoomView) => setView(next);
    const onError = (code: ErrorCode) => toast.error(ERROR_MESSAGES[code]);
    const onDisconnect = () => {
      if (!joined) return;
      wasOffline = true;
      clearTimeout(reconnectedTimer);
      setOnline(false);
      setReconnected(false);
    };

    socket.on('connect', join);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onState);
    socket.on('room:error', onError);
    if (socket.connected) join();
    else socket.connect(code);

    return () => {
      clearTimeout(reconnectedTimer);
      socket.off('connect', join);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onState);
      socket.off('room:error', onError);
      socket.disconnect();
    };
  }, [code, clientId, name]);

  const leave = useCallback(() => {
    socket.emit('room:leave');
    socket.disconnect();
  }, []);

  const value = useMemo(
    () => ({ status, view, error, online, reconnected, leave }),
    [status, view, error, online, reconnected, leave],
  );
  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoomState(): RoomState {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error('useRoomState must be used inside a RoomProvider');
  return ctx;
}
