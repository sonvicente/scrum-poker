import { ROOM_TTL_MS } from "@scrum-poker/shared";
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
import { ConnectionBanner } from "@/features/room/components/ConnectionBanner";
import { ParticipantList } from "@/features/room/components/ParticipantList";
import { Controls } from "@/features/voting/components/Controls";
import { Deck } from "@/features/voting/components/Deck";
import { Result } from "@/features/voting/components/Result";
import { useVotingActions } from "@/features/voting/hooks/useVotingActions";

export function RoomRoute() {
  const { code: rawCode = "" } = useParams();
  const code = rawCode.trim().toUpperCase();
  const { identity, setName } = useIdentity();

  if (!identity) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-4">
        <NameForm onSubmit={setName} roomCode={code} />
      </main>
    );
  }

  return (
    <RoomProvider code={code} identity={identity}>
      <RoomScreen code={code} identity={identity} onRename={setName} />
    </RoomProvider>
  );
}

const EMPTY_ROOM_HOURS = ROOM_TTL_MS / 3_600_000;

function RoomScreen({
  code,
  identity,
  onRename,
}: {
  code: string;
  identity: Identity;
  onRename: (name: string) => void;
}) {
  const { status, view, error, online, reconnected, leave } = useRoomState();
  const navigate = useNavigate();
  const { cast, reveal, reset } = useVotingActions();

  async function startNewRoom() {
    const result = await createRoom(identity);
    if (result.ok) navigate(`/sala/${result.data.code}`);
    else toast.error(ERROR_MESSAGES[result.error]);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copiado");
    } catch {
      toast.error("Não foi possível copiar. Copie o endereço na barra do navegador.");
    }
  }

  function exit() {
    leave();
    navigate("/");
  }

  if (status === "error" && error === "NAME_TAKEN") {
    return (
      <main className="flex min-h-dvh items-center justify-center p-4">
        <NameForm
          onSubmit={onRename}
          roomCode={code}
          notice={`Já existe alguém chamado ${identity.name} nesta sala. Escolha outro nome.`}
        />
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-4 text-center">
        <div className="flex flex-col gap-2">
          <p className="text-lg font-semibold">
            {ERROR_MESSAGES[error ?? "INVALID_PAYLOAD"]}
          </p>
          {error === "ROOM_NOT_FOUND" && (
            <p className="text-sm text-muted-foreground">
              O código {code} não existe ou a sala ficou {EMPTY_ROOM_HOURS} horas
              vazia. Confira o código com quem te convidou.
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button onClick={startNewRoom}>Criar nova sala</Button>
          <Button variant="outline" onClick={() => navigate("/")}>
            Voltar ao início
          </Button>
        </div>
      </main>
    );
  }

  if (status === "connecting" || !view) {
    return (
      <main
        role="status"
        aria-live="polite"
        className="mx-auto flex max-w-3xl flex-col gap-8 p-4 pt-8"
      >
        <div className="flex flex-col gap-3">
          <div className="h-3 w-24 animate-pulse rounded bg-input/60" />
          <div className="h-8 w-48 animate-pulse rounded bg-input/60" />
        </div>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-9 sm:gap-3">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-input/50" />
          ))}
        </div>
        <p className="text-center text-sm text-muted-foreground">Conectando…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 px-4 pt-8 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Código da sala</p>
          <div className="flex items-center gap-3">
            <p className="font-mono text-3xl font-semibold tracking-[0.2em]">
              {view.code}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={copyLink}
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
      {view.revealed && <Result participants={view.participants} />}
      <ParticipantList
        participants={view.participants}
        revealed={view.revealed}
      />
      <ConnectionBanner online={online} reconnected={reconnected} />
    </main>
  );
}
