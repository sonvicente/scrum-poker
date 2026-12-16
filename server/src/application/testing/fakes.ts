import type { Room } from '../../domain/room';
import { InMemoryRoomRepository } from '../../infrastructure/in-memory-room-repository';
import type { Clock, CodeGenerator, Deps, Notifier } from '../ports';

export class FakeClock implements Clock {
  constructor(private t = 1_000_000) {}
  now(): number {
    return this.t;
  }
  advance(ms: number): void {
    this.t += ms;
  }
}

export class SequenceCodeGenerator implements CodeGenerator {
  private i = 0;
  constructor(private codes: string[]) {}
  next(): string {
    const code = this.codes[Math.min(this.i, this.codes.length - 1)]!;
    this.i += 1;
    return code;
  }
}

export class SpyNotifier implements Notifier {
  changed: Room[] = [];
  roomChanged(room: Room): void {
    this.changed.push(room);
  }
}

export function makeDeps(codes: string[] = ['ABC234']) {
  const clock = new FakeClock();
  const notifier = new SpyNotifier();
  const rooms = new InMemoryRoomRepository();
  const deps: Deps = { rooms, clock, codes: new SequenceCodeGenerator(codes), notifier };
  return { deps, clock, notifier, rooms };
}
