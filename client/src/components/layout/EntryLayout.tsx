import type { ReactNode } from 'react';
import smarexCard from '@/assets/smarex.webp';

export const TAGLINE =
  'Cada um escolhe sua carta em segredo. Quando todos votaram, o time revela junto e vê onde as estimativas divergem.';

/**
 * Frame shared by every screen that is not the voting room (landing, name form, errors):
 * the product name and what it does on one side, the task on the other.
 */
export function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl grid-cols-1 content-center items-center gap-12 px-6 py-12 md:grid-cols-[1.15fr_1fr] md:gap-16">
      <section className="rise-in flex justify-center md:justify-start">
        <img
          src={smarexCard}
          width={864}
          height={1152}
          fetchPriority="high"
          alt="Carta SMAREX Scrum Poker: um jacaré de óculos e fones segurando cartas de estimativa"
          className="h-auto max-h-72 w-auto drop-shadow-xl md:max-h-[34rem]"
        />
        <h1 className="sr-only">Scrum Poker</h1>
        <p className="sr-only">{TAGLINE}</p>
      </section>
      <div className="flex justify-center md:mt-16 md:justify-start">{children}</div>
    </main>
  );
}
