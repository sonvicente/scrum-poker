import { Check, User, WifiOff } from 'lucide-react';
import { GRACE_MS, type ParticipantView } from '@scrum-poker/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const GRACE_MINUTES = GRACE_MS / 60_000;

type TileState = 'voted' | 'thinking' | 'revealed' | 'none';

function tileState(p: ParticipantView, revealed: boolean): TileState {
  if (revealed) return p.vote !== null ? 'revealed' : 'none';
  return p.hasVoted ? 'voted' : 'thinking';
}

// The words stay in the page for screen readers; the tile itself speaks in shapes:
// three dots while thinking, a check once voted.
const SR_TEXT: Record<'voted' | 'thinking', string> = { voted: 'votou', thinking: 'pensando' };
const HOVER_TEXT: Record<'voted' | 'thinking', string> = { voted: 'Votou', thinking: 'Pensando' };

const TILE_BASE =
  'relative flex h-14 min-w-12 items-center justify-center rounded-lg border px-2 text-center transition-colors duration-300';
const TILE_CLASS: Record<TileState, string> = {
  voted: 'border-primary/25 bg-accent text-accent-foreground',
  thinking: 'border-dashed border-input bg-transparent',
  revealed: 'border-primary/25 bg-card font-mono text-lg font-semibold text-foreground shadow-chip',
  none: 'border-dashed border-input bg-transparent text-muted-foreground',
};

function VoteTile({ p, revealed }: { p: ParticipantView; revealed: boolean }) {
  const state = tileState(p, revealed);
  const live = state === 'voted' || state === 'thinking';
  return (
    <span data-state={state} className={cn(TILE_BASE, TILE_CLASS[state])}>
      {live && (
        // The hover text sits on an aria-hidden layer so screen readers get the words once, from the sr-only text.
        <span
          aria-hidden="true"
          title={HOVER_TEXT[state]}
          className="absolute inset-0 flex items-center justify-center"
        >
          {state === 'voted' ? (
            <Check className="size-5" strokeWidth={2.5} />
          ) : (
            <span className="flex gap-1">
              <span className="size-1.5 rounded-full bg-input" />
              <span className="size-1.5 rounded-full bg-input" />
              <span className="size-1.5 rounded-full bg-input" />
            </span>
          )}
        </span>
      )}
      <span className={live ? 'sr-only' : undefined}>
        {state === 'revealed' ? p.vote : live ? SR_TEXT[state] : '—'}
      </span>
    </span>
  );
}

// The icon square says who is who: dark for you, crossed-out signal for someone who dropped.
function PresenceIcon({ p }: { p: ParticipantView }) {
  const offline = !p.connected;
  return (
    <span
      data-presence={offline ? 'offline' : 'online'}
      className={cn(
        'relative flex size-9 shrink-0 items-center justify-center rounded-[10px]',
        offline
          ? 'bg-muted text-muted-foreground'
          : p.isMe
            ? 'bg-primary text-primary-foreground'
            : 'bg-accent text-accent-foreground',
      )}
    >
      <span
        aria-hidden="true"
        title={offline ? `Desconectado. A vaga e o voto ficam guardados por ${GRACE_MINUTES} minutos.` : undefined}
        className="absolute inset-0 flex items-center justify-center"
      >
        {offline ? <WifiOff className="size-5" /> : <User className="size-5" />}
      </span>
      {offline && <span className="sr-only">desconectado</span>}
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
                <PresenceIcon p={p} />
                <span className="flex min-w-0 items-baseline gap-1.5">
                  <span className="truncate font-medium">{p.name}</span>
                  {p.isMe && <span className="shrink-0 text-muted-foreground">(você)</span>}
                </span>
              </span>
              <VoteTile p={p} revealed={revealed} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
