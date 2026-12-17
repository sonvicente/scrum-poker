import { ROOM_TTL_MS } from "@scrum-poker/shared";
import { toast } from "sonner";
import { useNavigate, useParams } from "react-router-dom";
import smarexLogo from "@/assets/smarex-logo-dino.webp";
import { LogOut } from "lucide-react";
import { EntryLayout } from "@/components/layout/EntryLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { RoomAnnouncer } from "@/features/room/components/RoomAnnouncer";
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
      <EntryLayout>
        <NameForm onSubmit={setName} roomCode={code} />
      </EntryLayout>
    );
  }

  return (
    <RoomProvider code={code} identity={identity}>
      <RoomScreen code={code} identity={identity} onRename={setName} />
    </RoomProvider>
  );
}

const EMPTY_ROOM_HOURS = ROOM_TTL_MS / 3_600_000;

// Errors where trying the same room again can work; for the others the room is gone or closed to you.
const RETRYABLE: ReadonlyArray<string> = ["SERVER_BUSY", "RATE_LIMITED", "ROOM_FULL"];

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
      <EntryLayout>
        <NameForm
          onSubmit={onRename}
          roomCode={code}
          notice={`Já existe alguém chamado ${identity.name} nesta sala. Escolha outro nome.`}
        />
      </EntryLayout>
    );
  }

  if (status === "error") {
    const retryable = error !== null && RETRYABLE.includes(error);
    return (
      <EntryLayout>
        <Card className="rise-in w-full max-w-sm">
          <CardHeader>
            <CardTitle>{ERROR_MESSAGES[error ?? "INVALID_PAYLOAD"]}</CardTitle>
            {error === "ROOM_NOT_FOUND" && (
              <p className="text-sm text-muted-foreground">
                O código {code} não existe ou a sala ficou {EMPTY_ROOM_HOURS} horas
                vazia. Confira o código com quem te convidou.
              </p>
            )}
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {retryable && (
              <Button onClick={() => window.location.reload()}>Tentar de novo</Button>
            )}
            <Button variant={retryable ? "outline" : "default"} onClick={startNewRoom}>
              Criar nova sala
            </Button>
            <Button variant="outline" onClick={() => navigate("/")}>
              Voltar ao início
            </Button>
          </CardContent>
        </Card>
      </EntryLayout>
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

  const voted = view.participants.filter((p) => p.hasVoted).length;
  const total = view.participants.length;
  const controls = (
    <Controls
      revealed={view.revealed}
      onReveal={reveal}
      onReset={reset}
      voted={voted}
      total={total}
    />
  );
  const participants = (
    <ParticipantList participants={view.participants} revealed={view.revealed} />
  );

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 px-4 pt-6 pb-24">
      <header className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <img
            src={smarexLogo}
            width={240}
            height={80}
            alt="SMAREX Scrum Poker"
            className="-ml-6 h-16 w-auto"
          />
          <Button variant="outline" size="sm" onClick={exit}>
            Sair
            <LogOut aria-hidden="true" />
          </Button>
        </div>
        <h1 className="sr-only">Scrum Poker</h1>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <span className="text-sm text-muted-foreground">Sala</span>
          <span className="font-mono text-2xl font-semibold tracking-[0.18em]">
            {view.code}
          </span>
          <Button variant="outline" size="sm" onClick={copyLink}>
            Copiar link
          </Button>
        </div>
      </header>

      {view.revealed ? (
        <>
          <Result participants={view.participants} />
          {controls}
          <Deck selected={view.myVote} disabled compact onSelect={cast} />
          {participants}
        </>
      ) : (
        <>
          <Deck selected={view.myVote} disabled={false} onSelect={cast} />
          {controls}
          {participants}
        </>
      )}

      <RoomAnnouncer participants={view.participants} revealed={view.revealed} />
      <ConnectionBanner online={online} reconnected={reconnected} />
    </main>
  );
}
