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
      <main className="flex min-h-dvh items-center justify-center p-4">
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
    <main className="mx-auto grid min-h-dvh max-w-5xl grid-cols-1 items-center gap-12 px-6 py-12 md:grid-cols-[1.15fr_1fr] md:gap-16">
      <section className="rise-in flex flex-col gap-5 md:pb-10">
        <h1 className="text-5xl font-semibold leading-[1.02] tracking-[-0.04em] md:text-7xl">
          Scrum Poker
        </h1>
        <p className="max-w-[34ch] text-lg text-muted-foreground">
          Cada um escolhe sua carta em segredo. Quando todos votaram, o time revela junto e vê onde
          as estimativas divergem.
        </p>
      </section>
      <div className="md:mt-16">
        <JoinForm
          onJoin={(code) => navigate(`/sala/${code}`)}
          onCreate={handleCreate}
          greeting={
            <div className="flex items-center gap-3 rounded-t-2xl border-b border-border/70 bg-muted/70 py-2.5 pr-3 pl-4">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-accent text-sm font-semibold text-accent-foreground"
              >
                {Array.from(identity.name.trim())[0]?.toUpperCase()}
              </span>
              <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground" title={identity.name}>
                Olá, <span className="font-medium text-foreground">{identity.name}</span>
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 shrink-0 px-2.5 text-muted-foreground hover:text-accent-foreground"
                onClick={() => setEditingName(true)}
              >
                Trocar nome
              </Button>
            </div>
          }
        />
      </div>
    </main>
  );
}
