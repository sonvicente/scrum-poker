import { Button } from '@/components/ui/button';

export function Controls({
  revealed,
  onReveal,
  onReset,
}: {
  revealed: boolean;
  onReveal: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-center gap-3">
      <Button size="lg" onClick={onReveal} disabled={revealed}>
        Revelar
      </Button>
      <Button size="lg" variant="outline" onClick={onReset}>
        Nova votação
      </Button>
    </div>
  );
}
