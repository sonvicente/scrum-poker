import { useState, type FormEvent } from "react";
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
    <Card className="rise-in w-full max-w-sm">
      <CardHeader>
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
          <CardTitle>Como você se chama?</CardTitle>
        )}
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="name" className="text-sm font-medium">
            Seu nome
          </label>
          <Input
            id="name"
            value={value}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => setValue(e.target.value)}
            autoComplete="nickname"
            aria-invalid={error ? true : undefined}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit">Continuar</Button>
        </form>
      </CardContent>
    </Card>
  );
}
