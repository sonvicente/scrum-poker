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
    'flex h-14 min-w-12 items-center justify-center rounded-lg border px-2 text-center transition-colors duration-300',
    hasCard
      ? 'border-primary/25 bg-card text-foreground shadow-chip'
      : 'border-dashed border-input bg-transparent text-muted-foreground',
    revealed ? 'font-mono text-lg font-semibold' : 'text-xs font-medium',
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
        <ul aria-label="Participantes" className="flex flex-col divide-y divide-border/70">
          {participants.map((p) => (
            <li
              key={p.id}
              className={cn(
                'flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0',
                !p.connected && 'opacity-60',
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-accent text-sm font-semibold text-accent-foreground"
                >
                  {Array.from(p.name.trim())[0]?.toUpperCase()}
                </span>
                <span className="truncate font-medium">{p.name}</span>
              </span>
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
