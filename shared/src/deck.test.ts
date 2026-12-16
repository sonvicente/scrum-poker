import { describe, expect, it } from 'vitest';
import { DECK, isCard } from './deck';

describe('deck', () => {
  it('DECK is the fixed Fibonacci sequence plus ? and coffee', () => {
    expect([...DECK]).toEqual(['1', '2', '3', '5', '8', '13', '21', '?', '☕']);
  });
  it('isCard accepts deck values only', () => {
    expect(isCard('5')).toBe(true);
    expect(isCard('4')).toBe(false);
    expect(isCard(5)).toBe(false);
    expect(isCard(undefined)).toBe(false);
  });
});
