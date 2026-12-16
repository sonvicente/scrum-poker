import { useState } from 'react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ERROR_MESSAGES } from '@/lib/error-messages';
import { NameForm } from '@/features/identity/components/NameForm';
import { useIdentity } from '@/features/identity/hooks/useIdentity';
import { createRoom } from '@/features/room/api/createRoom';
import { JoinForm } from '@/features/room/components/JoinForm';

export function LandingRoute() {
  const { identity, setName } = useIdentity();
  const [editingName, setEditingName] = useState(false);
  const navigate = useNavigate();

  if (!identity || editingName) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <NameForm
          onSubmit={(name) => {
            setName(name);
            setEditingName(false);
          }}
        />
      </main>
    );
  }

  async function handleCreate() {
    if (!identity) return;
    const result = await createRoom(identity);
    if (result.ok) navigate(`/sala/${result.data.code}`);
    else toast.error(ERROR_MESSAGES[result.error]);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
      <h1 className="text-2xl font-bold">Scrum Poker</h1>
      <p className="text-sm text-muted-foreground">
        Olá, {identity.name}.{' '}
        <Button variant="ghost" size="sm" onClick={() => setEditingName(true)}>
          Trocar nome
        </Button>
      </p>
      <JoinForm onJoin={(code) => navigate(`/sala/${code}`)} onCreate={handleCreate} />
    </main>
  );
}
