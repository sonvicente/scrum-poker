import { useState, type FormEvent } from 'react';
import { MAX_NAME_LENGTH, nameSchema } from '@scrum-poker/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export function NameForm({ onSubmit }: { onSubmit: (name: string) => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = nameSchema.safeParse(value);
    if (!parsed.success) {
      setError('Digite seu nome');
      return;
    }
    setError(null);
    onSubmit(parsed.data);
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Como você se chama?</CardTitle>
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
          />
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button type="submit">Continuar</Button>
        </form>
      </CardContent>
    </Card>
  );
}
