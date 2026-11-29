import Link from "next/link";
import type { ReactNode } from "react";
import { CONTACT_EMAIL } from "@/lib/site";

interface LegalPageProps {
  title: string;
  updated: string;
  children: ReactNode;
}

/** Shared frame for the Privacy and Terms pages. */
export function LegalPage({ title, updated, children }: LegalPageProps) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <header className="border-b border-zinc-900/[0.08]">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-baseline gap-1.5" aria-label="Hada home">
            <span className="font-display text-2xl font-semibold">Hada</span>
            <span aria-hidden className="text-xs text-zinc-500">하다</span>
          </Link>
          <nav aria-label="Legal" className="flex gap-4 text-sm text-zinc-600">
            <Link href="/privacy" className="py-2 hover:text-zinc-950">Privacy</Link>
            <Link href="/terms" className="py-2 hover:text-zinc-950">Terms</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="font-display text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">{title}</h1>
        <p className="mt-3 text-sm text-zinc-500">Last updated {updated}</p>
        <div className="mt-10 space-y-8 leading-relaxed text-zinc-700 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-zinc-950 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
          {children}
        </div>
        <p className="mt-12 border-t border-zinc-900/10 pt-6 text-sm text-zinc-500">
          Questions? Email <a href={`mailto:${CONTACT_EMAIL}`} className="text-zinc-950 underline underline-offset-2">{CONTACT_EMAIL}</a>.
        </p>
      </main>
    </div>
  );
}
