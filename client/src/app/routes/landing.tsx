import { useState } from 'react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { EntryLayout } from '@/components/layout/EntryLayout';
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
      <EntryLayout>
        <NameForm
          onSubmit={(name) => {
            setName(name);
            setEditingName(false);
          }}
        />
      </EntryLayout>
    );
  }

  async function handleCreate() {
    if (!identity) return;
    const result = await createRoom(identity);
    if (result.ok) navigate(`/sala/${result.data.code}`);
    else toast.error(ERROR_MESSAGES[result.error]);
  }

  return (
    <EntryLayout>
      <JoinForm
        onJoin={(code) => navigate(`/sala/${code}`)}
        onCreate={handleCreate}
        greeting={
          <div className="flex items-center gap-3 border-b border-border/70 py-2.5 pr-3 pl-6">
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
    </EntryLayout>
  );
}
