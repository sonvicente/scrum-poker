import type { ParticipantView } from '@scrum-poker/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

function status(p: ParticipantView, revealed: boolean): string {
  if (revealed) return p.vote ?? '—';
  return p.hasVoted ? 'votou' : 'pensando';
}

export function ParticipantList({
  participants,
  revealed,
}: {
  participants: ParticipantView[];
  revealed: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Participantes ({participants.length})</CardTitle>
      </CardHeader>
      <CardContent>
        <ul aria-label="Participantes" className="flex flex-col gap-2">
          {participants.map((p) => (
            <li
              key={p.clientId}
              className={cn('flex items-center justify-between gap-3 text-sm', !p.connected && 'opacity-60')}
            >
              <span className="truncate font-medium">{p.name}</span>
              <span className="flex items-center gap-2">
                {!p.connected && <span className="text-xs text-muted-foreground">desconectado</span>}
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-xs',
                    revealed ? 'bg-primary text-primary-foreground font-semibold' : 'bg-muted',
                  )}
                >
                  {status(p, revealed)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
