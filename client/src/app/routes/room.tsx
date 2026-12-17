import type { ReactNode } from "react";
import { ROOM_TTL_MS } from "@scrum-poker/shared";
import { toast } from "sonner";
import { useNavigate, useParams } from "react-router-dom";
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
import { RoomHeader } from "@/features/room/components/RoomHeader";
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
        <Card className="rise-in flex w-full max-w-sm flex-col justify-center">
          <CardHeader className="text-center">
            <CardTitle>{ERROR_MESSAGES[error ?? "INVALID_PAYLOAD"]}</CardTitle>
            {error === "ROOM_NOT_FOUND" && (
              <p className="text-sm text-muted-foreground">
                O código {code} não existe ou a sala ficou {EMPTY_ROOM_HOURS} horas
                vazia. Confira o código com quem te convidou.
              </p>
            )}
          </CardHeader>
          <CardContent className="flex flex-wrap justify-center gap-2">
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
      <RoomBackdrop>
        <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 px-4 pt-6 pb-24">
          <RoomHeader onExit={exit} />
          <div role="status" aria-live="polite" className="flex flex-col gap-8">
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-9 sm:gap-3">
              {Array.from({ length: 9 }, (_, i) => (
                <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-input/50" />
              ))}
            </div>
            <p className="text-center text-sm text-muted-foreground">Conectando…</p>
          </div>
        </main>
      </RoomBackdrop>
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
    <RoomBackdrop>
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-8 px-4 pt-6 pb-24">
        <RoomHeader code={view.code} onExit={exit} onCopyLink={copyLink} />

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
    </RoomBackdrop>
  );
}

/** Same sage glow as the entry screens, centered behind the deck, so the room feels like the same place. */
function RoomBackdrop({ children }: { children: ReactNode }) {
  return <div className="sage-glow relative isolate [--glow-at:50%_35%]">{children}</div>;
}
