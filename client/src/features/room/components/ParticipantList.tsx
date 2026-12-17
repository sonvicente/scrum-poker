import type { ParticipantView } from '@scrum-poker/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

function status(p: ParticipantView, revealed: boolean): string {
  if (revealed) return p.vote ?? '—';
  return p.hasVoted ? 'votou' : 'pensando';
}

// A vote looks like a small white card; "no vote yet" is an empty dashed slot.
function voteCardClass(p: ParticipantView, revealed: boolean): string {
  const hasCard = revealed ? p.vote !== null : p.hasVoted;
  return cn(
    'flex h-14 min-w-10 items-center justify-center rounded-lg border px-2 text-center',
    hasCard ? 'bg-white text-foreground shadow-sm' : 'border-dashed bg-transparent text-muted-foreground',
    revealed ? 'text-lg font-bold' : 'text-xs font-medium',
  );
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
              key={p.id}
              className={cn('flex items-center justify-between gap-3 text-sm', !p.connected && 'opacity-60')}
            >
              <span className="truncate font-medium">{p.name}</span>
              <span className="flex items-center gap-2">
                {!p.connected && <span className="text-xs text-muted-foreground">desconectado</span>}
                <span className={voteCardClass(p, revealed)}>{status(p, revealed)}</span>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
