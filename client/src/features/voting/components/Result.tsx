import type { ParticipantView } from '@scrum-poker/shared';
import { Card, CardContent } from '@/components/ui/card';
import { computeStats } from '../utils/stats';

export function Result({ participants }: { participants: ParticipantView[] }) {
  const votes = participants.flatMap((p) => (p.vote ? [p.vote] : []));
  const { average, divergent } = computeStats(votes);
  const missing = participants.filter((p) => !p.vote);

  return (
    <Card>
      <CardContent className="rise-in flex flex-col gap-4 pt-6">
        <div className="flex items-baseline gap-3">
          <span className="text-sm text-muted-foreground">Média</span>
          <span data-testid="average" className="text-5xl font-semibold tracking-tight">
            {average === null ? '—' : average.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
          </span>
        </div>
        {divergent && (
          <p role="status" className="rounded-lg bg-warning px-3 py-2 text-sm font-medium text-warning-foreground">
            Votos divergentes — conversem
          </p>
        )}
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
