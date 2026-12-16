import type { Room } from '../domain/room';

export interface RoomRepository {
  get(code: string): Room | undefined;
  save(room: Room): void;
  delete(code: string): void;
  all(): Room[];
}

export interface Clock {
  now(): number;
}

export interface CodeGenerator {
  next(): string;
}

export interface Notifier {
  roomChanged(room: Room): void;
}

export type Deps = {
  rooms: RoomRepository;
  clock: Clock;
  codes: CodeGenerator;
  notifier: Notifier;
};
