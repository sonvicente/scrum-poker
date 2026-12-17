import { DECK, type Card } from '@scrum-poker/shared';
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
    <div className="flex flex-wrap justify-center gap-3" role="group" aria-label="Cartas">
      {DECK.map((card) => (
        <button
          key={card}
          type="button"
          disabled={disabled}
          aria-pressed={selected === card}
          onClick={() => onSelect(card)}
          className={cn(
            'flex h-25 w-17 cursor-pointer items-center justify-center rounded-xl border-2 bg-card text-2xl font-bold shadow-sm transition',
            'hover:-translate-y-1 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0',
            selected === card && '-translate-y-2 border-primary bg-primary text-primary-foreground',
          )}
        >
          {card}
        </button>
      ))}
    </div>
  );
}
