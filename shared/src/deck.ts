export const DECK = ['1', '2', '3', '5', '8', '13', '21', '?', '☕'] as const;

export type Card = (typeof DECK)[number];

export function isCard(value: unknown): value is Card {
  return typeof value === 'string' && (DECK as readonly string[]).includes(value);
}
