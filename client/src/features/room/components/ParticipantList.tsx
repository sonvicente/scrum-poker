import { Check, User, WifiOff } from 'lucide-react';
import type { ParticipantView } from '@scrum-poker/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type TileState = 'voted' | 'thinking' | 'offline' | 'revealed' | 'none';

function tileState(p: ParticipantView, revealed: boolean): TileState {
  if (revealed) return p.vote !== null ? 'revealed' : 'none';
  if (!p.connected) return 'offline';
  return p.hasVoted ? 'voted' : 'thinking';
}

// The words stay in the page for screen readers; the tile itself speaks in shapes:
// three dots while thinking, a check once voted, a crossed-out signal when offline.
function srText(p: ParticipantView, state: TileState): string {
  if (state === 'revealed') return p.vote ?? '—';
  if (state === 'none') return '—';
  if (state === 'offline') return 'desconectado';
  return state === 'voted' ? 'votou' : 'pensando';
}

const TILE_BASE =
  'flex h-14 min-w-12 items-center justify-center rounded-lg border px-2 text-center transition-colors duration-300';
const TILE_CLASS: Record<TileState, string> = {
  voted: 'border-primary/25 bg-accent text-accent-foreground',
  thinking: 'border-dashed border-input bg-transparent',
  offline: 'border-dashed border-input bg-transparent text-muted-foreground',
  revealed: 'border-primary/25 bg-card font-mono text-lg font-semibold text-foreground shadow-chip',
  none: 'border-dashed border-input bg-transparent text-muted-foreground',
};

function VoteTile({ p, revealed }: { p: ParticipantView; revealed: boolean }) {
  const state = tileState(p, revealed);
  const text = srText(p, state);
  return (
    <span data-state={state} className={cn(TILE_BASE, TILE_CLASS[state])}>
      {state === 'voted' && <Check aria-hidden="true" className="size-5" strokeWidth={2.5} />}
      {state === 'offline' && <WifiOff aria-hidden="true" className="size-5" />}
      {state === 'thinking' && (
        <span aria-hidden="true" className="flex gap-1">
          <span className="size-1.5 rounded-full bg-input" />
          <span className="size-1.5 rounded-full bg-input" />
          <span className="size-1.5 rounded-full bg-input" />
        </span>
      )}
      <span className={state === 'revealed' || state === 'none' ? undefined : 'sr-only'}>{text}</span>
    </span>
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
                  className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-accent text-accent-foreground"
                >
                  <User className="size-5" />
                </span>
                <span className="truncate font-medium">{p.name}</span>
              </span>
              <VoteTile p={p} revealed={revealed} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
