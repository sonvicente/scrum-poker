import { describe, expect, it } from 'vitest';
import { computeStats } from './stats';

describe('computeStats', () => {
  it('[3,5,8] -> average 5.3, divergent true (3 and 8 are 2 positions apart)', () => {
    expect(computeStats(['3', '5', '8'])).toEqual({ average: 5.3, divergent: true });
  });

  it('[5,8] -> adjacent, divergent false', () => {
    expect(computeStats(['5', '8'])).toEqual({ average: 6.5, divergent: false });
  });

  it('[5,5,5] -> unanimous, divergent false', () => {
    expect(computeStats(['5', '5', '5'])).toEqual({ average: 5, divergent: false });
  });

  it('[] -> average null, divergent false', () => {
    expect(computeStats([])).toEqual({ average: null, divergent: false });
  });

  it('["?","☕"] -> average null, divergent false, no NaN', () => {
    const stats = computeStats(['?', '☕']);
    expect(stats).toEqual({ average: null, divergent: false });
  });

  it('ignores ? and coffee when mixed with numbers', () => {
    expect(computeStats(['?', '5', '☕', '8'])).toEqual({ average: 6.5, divergent: false });
  });

  it('1 and 21 are far apart', () => {
    expect(computeStats(['1', '21']).divergent).toBe(true);
  });

  it('a single numeric vote is never divergent', () => {
    expect(computeStats(['13'])).toEqual({ average: 13, divergent: false });
  });
});
