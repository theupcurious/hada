"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, SlidersHorizontal } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { UserSettings } from "@/lib/types/database";

interface WikiPage { id: string; title: string }

const STYLE_LABELS: Record<string, string> = {
  writing_style: "Writing",
  recommendation_style: "Recommendations",
  planning_style: "Planning",
  work_rhythm: "Work rhythm",
};

function humanize(value: string): string {
  const text = value.replace(/[_-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The top of "What Hada knows": how you asked it to work (instructions and
 * working style from Account) and what it has written into your wiki. Saved
 * memories follow underneath in the memory list.
 */
export function KnowsSummary() {
  const supabase = useMemo(() => createClient(), []);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [wiki, setWiki] = useState<WikiPage[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void supabase.from("users").select("settings").single().then(({ data }) => {
      if (!cancelled) setSettings(((data?.settings ?? {}) as UserSettings));
    });
    void fetch("/api/documents", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
      .then((data: { documents?: Array<{ id: string; title: string; folder: string | null }> } | null) => {
        if (cancelled) return;
        setWiki((data?.documents ?? []).filter((doc) => doc.folder === "wiki" && !/^(index|log)$/i.test(doc.title)).map(({ id, title }) => ({ id, title })));
      })
      .catch(() => { if (!cancelled) setWiki([]); });
    return () => { cancelled = true; };
  }, [supabase]);

  const instructions = typeof settings?.custom_instructions === "string" ? settings.custom_instructions.trim() : "";
  const style = Object.entries(settings?.working_style ?? {}).filter(([, value]) => typeof value === "string" && value);
  const goals = settings?.assistant_preferences?.primary_goals ?? [];
  const projects = settings?.assistant_preferences?.current_projects ?? [];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section aria-labelledby="knows-how" className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <h3 id="knows-how" className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100"><SlidersHorizontal className="h-4 w-4 text-zinc-500" aria-hidden />How you like to work</h3>
          <Link href="/settings?tab=account" className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300">Edit</Link>
        </div>
        {!settings ? (
          <div aria-hidden className="mt-3 h-16 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        ) : !instructions && !style.length && !goals.length && !projects.length ? (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Nothing set yet. Tell Hada how you write, plan and decide in Account, and it follows that in every chat.</p>
        ) : (
          <dl className="mt-3 flex flex-col gap-2 text-sm">
            {style.map(([key, value]) => (
              <div key={key} className="flex gap-3"><dt className="w-32 shrink-0 text-zinc-600 dark:text-zinc-400">{STYLE_LABELS[key] ?? humanize(key)}</dt><dd className="text-zinc-900 dark:text-zinc-100">{humanize(String(value))}</dd></div>
            ))}
            {goals.length > 0 && <div className="flex gap-3"><dt className="w-32 shrink-0 text-zinc-600 dark:text-zinc-400">Goals</dt><dd className="text-zinc-900 dark:text-zinc-100">{goals.join(", ")}</dd></div>}
            {projects.length > 0 && <div className="flex gap-3"><dt className="w-32 shrink-0 text-zinc-600 dark:text-zinc-400">Projects</dt><dd className="text-zinc-900 dark:text-zinc-100">{projects.join(", ")}</dd></div>}
            {instructions && <div className="flex gap-3"><dt className="w-32 shrink-0 text-zinc-600 dark:text-zinc-400">Instructions</dt><dd className="line-clamp-3 whitespace-pre-line text-zinc-900 dark:text-zinc-100">{instructions}</dd></div>}
          </dl>
        )}
      </section>

      <section aria-labelledby="knows-wiki" className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <h3 id="knows-wiki" className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100"><BookOpen className="h-4 w-4 text-zinc-500" aria-hidden />Your wiki</h3>
          <Link href="/docs" className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-300">Open Docs</Link>
        </div>
        {wiki === null ? (
          <div aria-hidden className="mt-3 h-16 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        ) : wiki.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">No wiki pages yet. Ask Hada to “ingest this into my wiki” and it builds pages it can look up later.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{wiki.length} {wiki.length === 1 ? "page" : "pages"} Hada looks things up in.</p>
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {wiki.slice(0, 5).map((page) => (
                <li key={page.id} className="truncate"><Link href={`/docs?id=${encodeURIComponent(page.id)}`} className="text-zinc-900 hover:text-brand-700 dark:text-zinc-100 dark:hover:text-brand-300">{page.title}</Link></li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
