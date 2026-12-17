import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { isEditableTarget } from '@/lib/keyboard';

const CONFIRM_WINDOW_MS = 4000;

export function Controls({
  revealed,
  onReveal,
  onReset,
  voted = 0,
  total = 0,
}: {
  revealed: boolean;
  onReveal: () => void;
  onReset: () => void;
  /** How many people have voted, and how many are in the room. */
  voted?: number;
  total?: number;
}) {
  // Starting over before the reveal throws away votes nobody has seen yet: ask once.
  // After the reveal it is the normal next step, so it stays a single click.
  const [confirming, setConfirming] = useState(false);
  const armed = confirming && !revealed && voted > 0;

  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), CONFIRM_WINDOW_MS);
    return () => clearTimeout(timer);
  }, [confirming]);

  const requestReset = useCallback(() => {
    if (!revealed && voted > 0 && !confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    onReset();
  }, [revealed, voted, confirming, onReset]);

  // R reveals, N starts over. Plain keys only, never inside a field.
  const latest = useRef({ revealed, onReveal, requestReset });
  useEffect(() => {
    latest.current = { revealed, onReveal, requestReset };
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === 'r' && !latest.current.revealed) latest.current.onReveal();
      if (key === 'n') latest.current.requestReset();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex flex-col items-center gap-3">
      {!revealed && total > 0 && (
        <p className="text-sm text-muted-foreground">
          {voted} de {total} votaram
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        <Button size="lg" variant={revealed ? 'outline' : 'default'} onClick={onReveal} disabled={revealed}>
          Revelar
        </Button>
        <Button size="lg" variant={revealed || armed ? 'default' : 'outline'} onClick={requestReset}>
          {armed ? 'Confirmar nova votação' : 'Nova votação'}
        </Button>
      </div>
      <p aria-live="polite" className="min-h-5 text-sm text-warning-foreground">
        {armed ? 'Isso apaga os votos já dados.' : ''}
      </p>
      <p className="hidden text-xs text-muted-foreground pointer-fine:block">
        Atalhos: 1–9 escolhem a carta · R revela · N nova votação
      </p>
    </div>
  );
}
