import { DECK, type Card } from '@scrum-poker/shared';
import type * as React from 'react';
import { cn } from '@/lib/utils';

export function Deck({
  selected,
  disabled,
  onSelect,
}: {
  selected: Card | null;
  disabled: boolean;
  onSelect: (card: Card) => void;
}) {
  return (
    <div className="grid grid-cols-5 gap-2 py-3 sm:grid-cols-9 sm:gap-3" role="group" aria-label="Cartas">
      {DECK.map((card, index) => (
        <button
          key={card}
          style={{ '--i': index } as React.CSSProperties}
          type="button"
          disabled={disabled}
          aria-pressed={selected === card}
          onClick={() => onSelect(card)}
          className={cn(
            'rise-in flex aspect-[2/3] w-full cursor-pointer items-center justify-center rounded-xl border border-border bg-card font-mono text-2xl font-semibold shadow-card',
            !/^\d+$/.test(card) && 'font-sans text-3xl',
            'transition-[transform,box-shadow,background-color,color,border-color] duration-300 ease-(--ease-out-expo)',
            'hover:-translate-y-1.5 hover:border-primary/60 hover:shadow-card-lift',
            'active:translate-y-0 active:scale-[0.97]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-card',
            selected === card &&
              '-translate-y-3 border-primary bg-primary text-primary-foreground shadow-card-lift hover:-translate-y-3 hover:border-primary',
          )}
        >
          {card}
        </button>
      ))}
    </div>
  );
}
