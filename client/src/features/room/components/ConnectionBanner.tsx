import { GRACE_MS } from '@scrum-poker/shared';

const GRACE_MINUTES = GRACE_MS / 60_000;

/**
 * Tells the person when the connection dropped and came back. The region is always mounted
 * so assistive tech announces the change; it sits at the bottom to stay clear of the toasts.
 */
export function ConnectionBanner({ online, reconnected }: { online: boolean; reconnected: boolean }) {
  const message = !online
    ? `Sem conexão. Tentando reconectar… Sua vaga e seu voto ficam guardados por ${GRACE_MINUTES} minutos.`
    : reconnected
      ? 'Reconectado.'
      : null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-10 flex justify-center px-4"
    >
      {message && (
        <p
          className={
            'rise-in max-w-md rounded-xl px-4 py-2.5 text-center text-sm font-medium shadow-card-lift ' +
            (online ? 'bg-primary text-primary-foreground' : 'bg-warning text-warning-foreground')
          }
        >
          {message}
        </p>
      )}
    </div>
  );
}
