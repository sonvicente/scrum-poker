import type { ReactNode } from 'react';
import smarexCard from '@/assets/smarex.webp';

export const TAGLINE =
  'Cada um escolhe sua carta em segredo. Quando todos votaram, o time revela junto e vê onde as estimativas divergem.';

/**
 * Frame shared by every screen that is not the voting room (landing, name form, errors):
 * the SMAREX card and the task side by side, same height on wide screens so they read as one piece.
 * The product name and what it does stay in the page for screen readers only.
 */
export function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <div className="sage-glow relative isolate">
      <main className="mx-auto grid min-h-dvh max-w-4xl grid-cols-1 content-center justify-center gap-8 px-6 py-12 md:grid-cols-[auto_21.25rem] md:items-stretch md:gap-10">
        <section className="rise-in flex items-center justify-center">
          <img
            src={smarexCard}
            width={722}
            height={1019}
            fetchPriority="high"
            alt="Carta SMAREX Scrum Poker: um jacaré de óculos e fones segurando cartas de estimativa"
            className="h-auto max-h-72 w-auto drop-shadow-xl md:h-[30rem] md:max-h-none"
          />
          <h1 className="sr-only">Scrum Poker</h1>
          <p className="sr-only">{TAGLINE}</p>
        </section>
        <div className="flex justify-center md:min-h-[30rem]">{children}</div>
      </main>
    </div>
  );
}
