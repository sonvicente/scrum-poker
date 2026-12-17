import type * as React from 'react';
import { DECK, type ParticipantView } from '@scrum-poker/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { computeStats, isNumericCard } from '../utils/stats';

export function Result({ participants }: { participants: ParticipantView[] }) {
  const votes = participants.flatMap((p) => (p.vote ? [p.vote] : []));
  const { average, divergent } = computeStats(votes);
  const missing = participants.filter((p) => !p.vote);

  // One column per value that got votes, in deck order: the shape of the votes is the result.
  const groups = DECK.map((card) => ({ card, people: participants.filter((p) => p.vote === card) })).filter(
    (group) => group.people.length > 0,
  );
  const numeric = groups.filter((group) => isNumericCard(group.card));
  const lowest = divergent ? numeric[0] : undefined;
  const highest = divergent ? numeric[numeric.length - 1] : undefined;
  const unanimous = groups.length === 1 && votes.length >= 2;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Votos revelados</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {groups.length > 0 && (
          <ul aria-label="Votos por valor" className="flex flex-wrap gap-x-5 gap-y-4">
            {groups.map((group, index) => {
              const tag = group === lowest ? 'menor' : group === highest ? 'maior' : null;
              return (
                <li
                  key={group.card}
                  style={{ '--i': index } as React.CSSProperties}
                  className="rise-in flex w-24 flex-col items-center gap-1.5 text-center"
                >
                  <span
                    className={cn(
                      'flex h-18 w-13 items-center justify-center rounded-xl border font-mono text-3xl font-semibold shadow-chip',
                      unanimous
                        ? 'border-primary bg-primary text-primary-foreground'
                        : tag
                          ? 'border-warning-foreground/35 bg-warning text-warning-foreground'
                          : 'border-border bg-card',
                      !isNumericCard(group.card) && 'font-sans',
                    )}
                  >
                    {group.card}
                  </span>
                  <span className="h-4 text-xs font-medium text-warning-foreground">{tag}</span>
                  <ul className="flex w-full flex-col text-sm text-muted-foreground">
                    {group.people.map((person) => (
                      <li key={person.id} className="truncate" title={person.name}>
                        {person.name}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}

        {divergent && (
          <p role="status" className="rounded-lg bg-warning px-3 py-2 text-sm font-medium text-warning-foreground">
            Votos divergentes — conversem
          </p>
        )}
        {unanimous && (
          <p role="status" className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-foreground">
            Todos votaram igual
          </p>
        )}

        <div className="flex items-baseline gap-2">
          <span className="text-sm text-muted-foreground">Média</span>
          <span data-testid="average" className="text-2xl font-semibold tracking-tight">
            {average === null ? '—' : average.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
          </span>
        </div>

        {missing.length > 0 && (
          <div className="text-sm">
            <span className="font-medium">Sem voto</span>
            <ul className="text-muted-foreground">
              {missing.map((p) => (
                <li key={p.id}>{p.name}</li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
