import { DECK, type Card } from '@scrum-poker/shared';

export type Stats = { average: number | null; divergent: boolean };

const NON_NUMERIC: readonly Card[] = ['?', '☕'];

export const isNumericCard = (card: Card): boolean => !NON_NUMERIC.includes(card);

export function computeStats(votes: Card[]): Stats {
  const numeric = votes.filter((card) => !NON_NUMERIC.includes(card));
  if (numeric.length === 0) return { average: null, divergent: false };

  const sum = numeric.reduce((total, card) => total + Number(card), 0);
  const average = Math.round((sum / numeric.length) * 10) / 10;

  const positions = numeric.map((card) => DECK.indexOf(card));
  const divergent = Math.max(...positions) - Math.min(...positions) >= 2;
  return { average, divergent };
}
