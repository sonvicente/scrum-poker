import { describe, expect, it } from 'vitest';
import { castPayloadSchema, createPayloadSchema, joinPayloadSchema, nameSchema } from './schemas';

describe('schemas', () => {
  it('nameSchema trims and enforces 1 to 30 chars', () => {
    expect(nameSchema.parse('  Ana ')).toBe('Ana');
    expect(nameSchema.safeParse('   ').success).toBe(false);
    expect(nameSchema.safeParse('a'.repeat(31)).success).toBe(false);
    expect(nameSchema.safeParse('a'.repeat(30)).success).toBe(true);
  });
  it('createPayloadSchema rejects null, numbers, missing fields and non-string name', () => {
    expect(createPayloadSchema.safeParse(null).success).toBe(false);
    expect(createPayloadSchema.safeParse(5).success).toBe(false);
    expect(createPayloadSchema.safeParse({ clientId: 'a' }).success).toBe(false);
    expect(createPayloadSchema.safeParse({ clientId: 'a', name: 7 }).success).toBe(false);
    expect(createPayloadSchema.safeParse({ clientId: 'a', name: 'Ana' }).success).toBe(true);
  });
  it('joinPayloadSchema requires code as a string', () => {
    expect(joinPayloadSchema.safeParse({ clientId: 'a', name: 'Ana' }).success).toBe(false);
    expect(joinPayloadSchema.safeParse({ clientId: 'a', name: 'Ana', code: 1 }).success).toBe(false);
    expect(joinPayloadSchema.safeParse({ clientId: 'a', name: 'Ana', code: 'ABC234' }).success).toBe(true);
  });
  it('castPayloadSchema needs an object with a card key', () => {
    expect(castPayloadSchema.safeParse(null).success).toBe(false);
    expect(castPayloadSchema.safeParse({ card: '5' }).success).toBe(true);
  });
});
