import { describe, expect, it } from 'vitest';
import { RandomCodeGenerator } from './random-code-generator';

describe('RandomCodeGenerator', () => {
  it('yields 6 chars from the allowed alphabet, no 0 O 1 I L', () => {
    const gen = new RandomCodeGenerator();
    for (let i = 0; i < 500; i++) {
      expect(gen.next()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    }
  });
});
