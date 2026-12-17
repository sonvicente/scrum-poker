import { useState, type FormEvent } from "react";
import { ArrowRight, User } from "lucide-react";
import { MAX_NAME_LENGTH, nameSchema } from "@scrum-poker/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function NameForm({
  onSubmit,
  roomCode,
  notice,
}: {
  onSubmit: (name: string) => void;
  /** When set, the person is arriving through a room link: say which room they are joining. */
  roomCode?: string;
  /** Replaces the "Como você se chama?" line, e.g. to explain why the name was refused. */
  notice?: string;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = nameSchema.safeParse(value);
    if (!parsed.success) {
      setError("Digite seu nome");
      return;
    }
    setError(null);
    onSubmit(parsed.data);
  }

  return (
    <Card className="rise-in flex w-full max-w-sm flex-col justify-center">
      <CardHeader className="text-center">
        {roomCode ? (
          <>
            <CardTitle>
              Entrar na sala{" "}
              <span className="font-mono tracking-[0.14em]">{roomCode}</span>
            </CardTitle>
            {notice ? (
              <p role="alert" className="text-sm text-destructive">
                {notice}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Como você se chama?
              </p>
            )}
          </>
        ) : (
          <>
            <CardTitle>Como você se chama?</CardTitle>
            <p className="text-sm text-muted-foreground">
              Seu nome aparecerá para a equipe durante as votações.
            </p>
          </>
        )}
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="name" className="sr-only">
            Seu nome
          </label>
          <div className="relative">
            <User
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="name"
              value={value}
              maxLength={MAX_NAME_LENGTH}
              onChange={(e) => setValue(e.target.value)}
              autoComplete="nickname"
              placeholder="Digite seu nome…"
              aria-invalid={error ? true : undefined}
              className="pl-9"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit">
            Continuar
            <ArrowRight aria-hidden="true" className="size-4" />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
