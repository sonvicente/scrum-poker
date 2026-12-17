import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function JoinForm({
  onJoin,
  onCreate,
  greeting,
}: {
  onJoin: (code: string) => void;
  onCreate: () => void;
  greeting?: ReactNode;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const code = value.trim().toUpperCase();
    if (!code) {
      setError("Digite o código da sala");
      return;
    }
    setError(null);
    onJoin(code);
  }

  return (
    <Card className="rise-in w-full max-w-sm">
      {greeting}
      <CardHeader className="pt-7">
        <CardTitle>Entrar em uma sala</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="code" className="text-sm font-medium">
            Código da sala
          </label>
          <Input
            id="code"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            className="font-mono uppercase tracking-widest"
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit">Entrar</Button>
        </form>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          ou
          <span className="h-px flex-1 bg-border" />
        </div>
        <Button type="button" variant="outline" onClick={onCreate}>
          Criar sala
        </Button>
      </CardContent>
    </Card>
  );
}
