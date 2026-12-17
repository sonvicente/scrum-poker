import { toast } from "sonner";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ERROR_MESSAGES } from "@/lib/error-messages";
import { RoomProvider, useRoomState } from "@/stores/room";
import { NameForm } from "@/features/identity/components/NameForm";
import {
  useIdentity,
  type Identity,
} from "@/features/identity/hooks/useIdentity";
import { createRoom } from "@/features/room/api/createRoom";
import { ParticipantList } from "@/features/room/components/ParticipantList";
import { Controls } from "@/features/voting/components/Controls";
import { Deck } from "@/features/voting/components/Deck";
import { Result } from "@/features/voting/components/Result";
import { useVotingActions } from "@/features/voting/hooks/useVotingActions";

export function RoomRoute() {
  const { code = "" } = useParams();
  const { identity, setName } = useIdentity();

  if (!identity) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <NameForm onSubmit={setName} />
      </main>
    );
  }

  return (
    <RoomProvider code={code.trim().toUpperCase()} identity={identity}>
      <RoomScreen identity={identity} onRename={setName} />
    </RoomProvider>
  );
}

function RoomScreen({
  identity,
  onRename,
}: {
  identity: Identity;
  onRename: (name: string) => void;
}) {
  const { status, view, error, leave } = useRoomState();
  const navigate = useNavigate();
  const { cast, reveal, reset } = useVotingActions();

  async function startNewRoom() {
    const result = await createRoom(identity);
    if (result.ok) navigate(`/sala/${result.data.code}`);
    else toast.error(ERROR_MESSAGES[result.error]);
  }

  function exit() {
    leave();
    navigate("/");
  }

  if (status === "error") {
    return (
      <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 p-4 text-center">
        <p className="text-lg font-semibold">
          {ERROR_MESSAGES[error ?? "INVALID_PAYLOAD"]}
        </p>
        {error === "NAME_TAKEN" ? (
          <NameForm onSubmit={onRename} />
        ) : (
          <div className="flex gap-2">
            <Button onClick={startNewRoom}>Criar nova sala</Button>
            <Button variant="outline" onClick={() => navigate("/")}>
              Voltar ao início
            </Button>
          </div>
        )}
      </main>
    );
  }

  if (status === "connecting" || !view) {
    return <main className="p-4 text-muted-foreground">Conectando…</main>;
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 p-4 *:my-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">Código da sala</p>
          <div className="flex items-center gap-3">
            <p className="font-mono text-2xl font-bold tracking-widest">
              {view.code}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard?.writeText(window.location.href);
                toast.success("Link copiado");
              }}
            >
              Copiar link
            </Button>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={exit}>
          Sair
        </Button>
      </header>
      <Deck selected={view.myVote} disabled={view.revealed} onSelect={cast} />
      <Controls revealed={view.revealed} onReveal={reveal} onReset={reset} />
      <ParticipantList
        participants={view.participants}
        revealed={view.revealed}
      />
      {view.revealed && <Result participants={view.participants} />}
    </main>
  );
}
