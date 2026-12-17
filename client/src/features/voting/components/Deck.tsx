import { useEffect } from 'react';
import type * as React from 'react';
import { DECK, type Card } from '@scrum-poker/shared';
import { cn } from '@/lib/utils';
import { isEditableTarget } from '@/lib/keyboard';

export function Deck({
  selected,
  disabled,
  compact = false,
  onSelect,
}: {
  selected: Card | null;
  disabled: boolean;
  /** After the reveal the deck steps back and only shows what you voted. */
  compact?: boolean;
  onSelect: (card: Card) => void;
}) {
  // 1-9 pick the cards in order. Plain keys only: never steal browser or OS shortcuts.
  useEffect(() => {
    if (disabled) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      const card = /^[1-9]$/.test(event.key) ? DECK[Number(event.key) - 1] : undefined;
      if (card) onSelect(card);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [disabled, onSelect]);

  return (
    <div
      className={cn('grid grid-cols-5 gap-2 py-3 sm:grid-cols-9 sm:gap-3', compact && 'py-0')}
      role="group"
      aria-label="Cartas"
    >
      {DECK.map((card, index) => (
        <button
          key={card}
          style={{ '--i': index } as React.CSSProperties}
          type="button"
          disabled={disabled}
          aria-pressed={selected === card}
          onClick={() => onSelect(card)}
          className={cn(
            'rise-in flex w-full cursor-pointer items-center justify-center rounded-xl border border-border bg-card font-mono font-semibold shadow-chip',
            compact ? 'h-11 text-base' : 'aspect-[2/3] text-2xl',
            'transition-[transform,box-shadow,background-color,color,border-color,opacity] duration-300 ease-(--ease-out-expo)',
            'hover:-translate-y-1.5 hover:border-primary/60 hover:shadow-card-lift',
            'active:translate-y-0 active:scale-[0.97]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:shadow-chip',
            !/^\d+$/.test(card) && 'font-sans',
            !/^\d+$/.test(card) && !compact && 'text-3xl',
            selected === card &&
              (compact
                ? 'border-primary bg-primary text-primary-foreground disabled:opacity-100'
                : '-translate-y-3 border-primary bg-primary text-primary-foreground shadow-card-lift hover:-translate-y-3 hover:border-primary'),
          )}
        >
          {card}
        </button>
      ))}
    </div>
  );
}
