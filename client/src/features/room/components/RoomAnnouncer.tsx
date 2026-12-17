import { useEffect, useRef, useState } from 'react';
import type { ParticipantView } from '@scrum-poker/shared';

/**
 * Says out loud (to screen readers only) what the room shows silently: who just voted,
 * that the votes were revealed, that a new round began. Starts quiet on the first render.
 */
export function RoomAnnouncer({
  participants,
  revealed,
}: {
  participants: ParticipantView[];
  revealed: boolean;
}) {
  const [message, setMessage] = useState('');
  const previous = useRef<{ voted: Set<string>; revealed: boolean } | null>(null);

  useEffect(() => {
    const voted = new Set(participants.filter((p) => p.hasVoted).map((p) => p.id));
    const before = previous.current;
    previous.current = { voted, revealed };
    if (!before) return;

    if (revealed !== before.revealed) {
      setMessage(revealed ? 'Votos revelados.' : 'Nova votação iniciada.');
      return;
    }
    if (revealed) return;
    const newcomers = participants.filter((p) => p.hasVoted && !before.voted.has(p.id) && !p.isMe);
    if (newcomers.length > 0) {
      const names = newcomers.map((p) => p.name).join(', ');
      setMessage(`${names} ${newcomers.length > 1 ? 'votaram' : 'votou'}. ${voted.size} de ${participants.length} votaram.`);
    }
  }, [participants, revealed]);

  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only">
      {message}
    </div>
  );
}
