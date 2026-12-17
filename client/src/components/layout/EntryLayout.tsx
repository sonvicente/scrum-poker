import type { ReactNode } from 'react';
import { BrandMark } from '@/components/brand/BrandMark';

export const TAGLINE =
  'Cada um escolhe sua carta em segredo. Quando todos votaram, o time revela junto e vê onde as estimativas divergem.';

/**
 * Frame shared by every screen that is not the voting room (landing, name form, errors):
 * the product name and what it does on one side, the task on the other.
 */
export function EntryLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl grid-cols-1 items-center gap-12 px-6 py-12 md:grid-cols-[1.15fr_1fr] md:gap-16">
      <section className="rise-in flex flex-col gap-5 md:pb-10">
        <BrandMark className="size-10 text-primary" />
        <h1 className="text-5xl font-semibold leading-[1.02] tracking-[-0.04em] md:text-7xl">
          Scrum Poker
        </h1>
        <p className="max-w-[34ch] text-lg text-muted-foreground">{TAGLINE}</p>
      </section>
      <div className="flex justify-center md:mt-16 md:justify-start">{children}</div>
    </main>
  );
}
