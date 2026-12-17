import type { ClientMessage, ClientToServerEvents, ServerMessage, ServerToClientEvents } from '@scrum-poker/shared';
import { SERVER_URL } from '@/config/env';

// A small socket with the surface the app uses (connect, emit with ack, on/off, connected),
// speaking the JSON protocol of the room Durable Object over a plain WebSocket.
// The URL names the room: /ws/<CODE> to enter one, /ws/new to have the server pick a code.
type Listener = (...args: never[]) => void;
type Ack = (result: never) => void;

const MAX_BACKOFF_MS = 10_000;

function wsUrl(target: string): string {
  const base = SERVER_URL ?? window.location.origin;
  return `${base.replace(/^http/, 'ws')}/ws/${target}`;
}

export class AppSocket {
  connected = false;
  private ws: WebSocket | null = null;
  private target = 'new';
  private wanted = false;
  private attempts = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private nextId = 1;
  private acks = new Map<number, Ack>();
  private outbox: ClientMessage[] = [];
  private listeners = new Map<string, Set<Listener>>();

  on(event: string, listener: Listener): void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(listener);
  }

  off(event: string, listener: Listener): void {
    this.listeners.get(event)?.delete(listener);
  }

  connect(target = 'new'): void {
    // 'new' always opens a fresh connection; a room code is reused when already connected to it.
    if (this.ws && this.target === target && target !== 'new') return;
    this.teardown();
    this.target = target;
    this.wanted = true;
    this.open();
  }

  disconnect(): void {
    this.wanted = false;
    this.teardown();
    this.outbox = [];
    this.acks.clear();
  }

  emit<E extends keyof ClientToServerEvents>(event: E, ...args: unknown[]): void {
    const last = args[args.length - 1];
    const ack = typeof last === 'function' ? (last as Ack) : undefined;
    const payload = args[0] !== ack ? args[0] : undefined;
    const message = { t: event, payload } as unknown as ClientMessage;
    if (ack) {
      const id = this.nextId++;
      this.acks.set(id, ack);
      (message as { id?: number }).id = id;
    }
    if (this.connected && this.ws) this.ws.send(JSON.stringify(message));
    else if (this.wanted) this.outbox.push(message);
  }

  private open(): void {
    const ws = new WebSocket(wsUrl(this.target));
    this.ws = ws;
    ws.onopen = () => {
      this.attempts = 0;
      this.connected = true;
      // Join/create must go first so queued votes are not rejected as NOT_IN_ROOM.
      this.dispatch('connect');
      const queued = this.outbox;
      this.outbox = [];
      for (const message of queued) ws.send(JSON.stringify(message));
    };
    ws.onmessage = (event) => this.receive(event.data);
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      const wasConnected = this.connected;
      this.connected = false;
      this.acks.clear();
      if (wasConnected) this.dispatch('disconnect');
      if (this.wanted && this.target !== 'new') this.scheduleRetry();
    };
  }

  private receive(data: unknown): void {
    if (typeof data !== 'string') return;
    let message: ServerMessage;
    try {
      message = JSON.parse(data) as ServerMessage;
    } catch {
      return;
    }
    if (message.t === 'ack') {
      const ack = this.acks.get(message.id);
      this.acks.delete(message.id);
      const result = message.result as { ok: boolean; data?: { code?: string } };
      // After creating a room, reconnections must go to that room.
      if (result.ok && result.data?.code) this.target = result.data.code;
      ack?.(message.result as never);
    } else if (message.t === 'room:state') this.dispatch('room:state', message.view);
    else if (message.t === 'room:error') this.dispatch('room:error', message.error);
  }

  private dispatch(event: keyof ServerToClientEvents | 'connect' | 'disconnect', ...args: unknown[]): void {
    for (const listener of [...(this.listeners.get(event) ?? [])]) (listener as (...a: unknown[]) => void)(...args);
  }

  private scheduleRetry(): void {
    const delay = Math.min(500 * 2 ** this.attempts, MAX_BACKOFF_MS);
    this.attempts++;
    this.retryTimer = setTimeout(() => {
      if (this.wanted) this.open();
    }, delay);
  }

  private teardown(): void {
    clearTimeout(this.retryTimer);
    const ws = this.ws;
    this.ws = null;
    this.connected = false;
    if (ws) {
      ws.onclose = null;
      ws.close();
    }
  }
}

export const socket = new AppSocket();
