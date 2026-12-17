import { LogOut } from 'lucide-react';
import smarexLogo from '@/assets/smarex-logo-dino.webp';
import { Button } from '@/components/ui/button';

/** Top of the voting room: logo on the left, Sair on the right, room code centered below. */
export function RoomHeader({
  code,
  onExit,
  onCopyLink,
}: {
  /** Not known yet while the room is still connecting. */
  code?: string;
  onExit: () => void;
  onCopyLink?: () => void;
}) {
  return (
    <header className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <img
          src={smarexLogo}
          width={172}
          height={78}
          decoding="async"
          alt="SMAREX Scrum Poker"
          className="h-16 w-auto"
        />
        <Button variant="outline" size="sm" onClick={onExit}>
          Sair
          <LogOut aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <h1 className="sr-only">Scrum Poker</h1>
      {code && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <span className="text-sm text-muted-foreground">Sala</span>
          <span className="font-mono text-2xl font-semibold tracking-[0.18em]">{code}</span>
          {onCopyLink && (
            <Button variant="outline" size="sm" onClick={onCopyLink}>
              Copiar link
            </Button>
          )}
        </div>
      )}
    </header>
  );
}
