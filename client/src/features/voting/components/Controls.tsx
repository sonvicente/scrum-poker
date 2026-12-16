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
    <div className="flex gap-2">
      <Button onClick={onReveal} disabled={revealed}>
        Revelar
      </Button>
      <Button variant="outline" onClick={onReset}>
        Nova votação
      </Button>
    </div>
  );
}
