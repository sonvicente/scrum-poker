import { randomInt } from 'node:crypto';
import type { CodeGenerator } from '../application/ports';

// No 0, O, 1, I or L: easy to dictate in a call.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export class RandomCodeGenerator implements CodeGenerator {
  next(): string {
    let code = '';
    for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
    return code;
  }
}
