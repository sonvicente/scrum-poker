import { vi } from 'vitest';

type Handler = (...args: never[]) => void;

export function createFakeSocket() {
  const handlers = new Map<string, Set<Handler>>();
  return {
    connected: false,
    on(event: string, handler: Handler) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(handler);
    },
    off(event: string, handler: Handler) {
      handlers.get(event)?.delete(handler);
    },
    emit: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    trigger(event: string, ...args: unknown[]) {
      for (const handler of [...(handlers.get(event) ?? [])]) (handler as (...a: unknown[]) => void)(...args);
    },
    listenerCount(event: string) {
      return handlers.get(event)?.size ?? 0;
    },
  };
}

export type FakeSocket = ReturnType<typeof createFakeSocket>;
