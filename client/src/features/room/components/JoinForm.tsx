import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Hash } from "lucide-react";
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
    <Card className="rise-in flex w-full max-w-sm flex-col">
      {greeting}
      <CardHeader className="mt-auto pt-7 text-center">
        <CardTitle>Entrar em uma sala</CardTitle>
      </CardHeader>
      <CardContent className="mb-auto flex flex-col gap-4">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="code" className="sr-only">
            Código da sala
          </label>
          <div className="relative">
            <Hash
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="code"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="Digite o código da sala…"
              aria-invalid={error ? true : undefined}
              className="pl-9 font-mono uppercase tracking-widest placeholder:font-sans placeholder:normal-case placeholder:tracking-normal"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit">
            Entrar
            <ArrowRight aria-hidden="true" className="size-4" />
          </Button>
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
