"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, CircleCheck, ListTodo, Inbox, Workflow } from "lucide-react";
import { briefingHeadline, briefingSuggestions, eventTime, localDate, upcomingEvents, type Briefing } from "@/lib/briefing";
import { dueLabel } from "@/lib/todos";
import { cn } from "@/lib/utils";

interface WelcomeBriefingProps {
  /** Sends a prompt to Hada (e.g. "Triage my unread email"). */
  onAsk: (prompt: string) => void;
  className?: string;
}

/**
 * Today at a glance on the chat home: calendar, unread mail, approvals waiting,
 * open to-dos and recent workflow results. Renders nothing until there is something real.
 */
export function WelcomeBriefing({ onAsk, className }: WelcomeBriefingProps) {
  const [briefing, setBriefing] = useState<Briefing | null>(null);
  // When the briefing was loaded; the headline and chips are worked out against it.
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/briefing", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Briefing | null) => {
        if (cancelled || !data) return;
        const now = new Date();
        setLoadedAt(now);
        setBriefing({ ...data, events: data.events ? upcomingEvents(data.events, now) : null, todos: Array.isArray(data.todos) ? data.todos : [] });
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return <div aria-hidden className={cn("h-28 w-full animate-pulse rounded-lg bg-zinc-200/50 dark:bg-zinc-800/50", className)} />;
  }
  if (!briefing || !loadedAt) return null;

  const upcoming = briefing.events ?? [];
  const hasCalendar = briefing.events !== null;
  const hasMail = briefing.emails !== null;
  const nothing = !hasCalendar && !hasMail && briefing.approvals === 0 && briefing.workflows.length === 0 && briefing.todos.length === 0;

  if (nothing) {
    return briefing.google === "not_connected" ? (
      <p className={cn("text-sm text-zinc-600 dark:text-zinc-400", className)}>
        <Link href="/settings?tab=integrations" className="font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300">Connect Google</Link>{" "}
        to see today’s calendar and unread mail here each morning.
      </p>
    ) : null;
  }

  const headline = briefingHeadline(briefing, loadedAt);
  const suggestions = briefingSuggestions(briefing, loadedAt);
  const today = localDate(loadedAt, briefing.timezone);

  return (
    <section aria-label="Today" className={cn("w-full overflow-hidden rounded-lg border border-zinc-200 bg-white text-left dark:border-zinc-800 dark:bg-zinc-900", className)}>
      {headline && (
        <div className="border-b border-zinc-100 px-4 py-3.5 dark:border-zinc-800">
          <p className="text-[15px] font-semibold leading-snug text-zinc-950 dark:text-zinc-50">{headline}</p>
          {suggestions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {suggestions.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => onAsk(suggestion)}
                  className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-200 dark:hover:border-brand-800 dark:hover:bg-brand-950/30 dark:hover:text-brand-300">
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {briefing.approvals > 0 && (
        <Link href="/approvals" className="flex items-center gap-2.5 border-b border-zinc-100 bg-brand-50 px-4 py-2.5 text-sm text-brand-900 hover:bg-brand-100 dark:border-zinc-800 dark:bg-brand-950/40 dark:text-brand-100 dark:hover:bg-brand-950/60">
          <CircleCheck className="h-4 w-4 shrink-0" aria-hidden />
          <span className="flex-1">{briefing.approvals === 1 ? "1 action is waiting for your approval" : `${briefing.approvals} actions are waiting for your approval`}</span>
          <span className="text-xs font-medium">Review</span>
        </Link>
      )}

      <div className="grid divide-y divide-zinc-100 dark:divide-zinc-800 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3">
          <h2 className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400"><CalendarDays className="h-3.5 w-3.5" aria-hidden />Today</h2>
          {!hasCalendar ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {briefing.google === "not_connected"
                ? <><Link href="/settings?tab=integrations" className="text-brand-700 underline-offset-2 hover:underline dark:text-brand-300">Connect Google</Link> to see your day.</>
                : "Your calendar couldn’t be loaded."}
            </p>
          ) : upcoming.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Nothing else on your calendar today.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1.5">
              {upcoming.slice(0, 5).map((event) => (
                <li key={event.id} className="flex gap-3 text-sm">
                  <span className="w-16 shrink-0 tabular-nums text-zinc-600 dark:text-zinc-400">{eventTime(event.start, briefing.timezone)}</span>
                  <span className="min-w-0 truncate text-zinc-900 dark:text-zinc-100">{event.title}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="px-4 py-3">
          <h2 className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400"><Inbox className="h-3.5 w-3.5" aria-hidden />Unread since yesterday</h2>
          {!hasMail ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {briefing.google === "not_connected" ? "Connect Google to see new mail here." : "Your inbox couldn’t be loaded."}
            </p>
          ) : briefing.emails!.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Inbox is clear.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1.5">
              {briefing.emails!.map((email) => (
                <li key={email.id} className="flex min-w-0 gap-2 text-sm">
                  <span className="max-w-[40%] shrink-0 truncate font-medium text-zinc-900 dark:text-zinc-100">{email.from}</span>
                  <span className="min-w-0 truncate text-zinc-600 dark:text-zinc-400">{email.subject}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {briefing.todos.length > 0 && (
        <div className="border-t border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <h2 className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400"><ListTodo className="h-3.5 w-3.5" aria-hidden />To-dos</h2>
          <ul className="mt-2 flex flex-col gap-1.5">
            {briefing.todos.map((todo) => (
              <li key={todo.id} className="flex min-w-0 gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-zinc-900 dark:text-zinc-100">{todo.title}</span>
                {todo.dueOn && (
                  <span className={cn("shrink-0 text-xs tabular-nums", todo.dueOn <= today ? "font-medium text-brand-700 dark:text-brand-300" : "text-zinc-500 dark:text-zinc-400")}>
                    {dueLabel(todo.dueOn, today)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {briefing.workflows.length > 0 && (
        <div className="border-t border-zinc-100 px-4 py-3 dark:border-zinc-800">
          <h2 className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400"><Workflow className="h-3.5 w-3.5" aria-hidden />Workflows since yesterday</h2>
          <ul className="mt-2 flex flex-col gap-1.5">
            {briefing.workflows.map((run) => (
              <li key={run.runId} className="flex min-w-0 gap-2 text-sm">
                <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", run.status === "completed" ? "bg-emerald-500" : "bg-amber-500")} aria-hidden />
                <span className="min-w-0 truncate text-zinc-900 dark:text-zinc-100">{run.title}</span>
                {run.status !== "completed" && <span className="shrink-0 text-xs text-amber-700 dark:text-amber-300">{run.status === "timeout" ? "Timed out" : "Failed"}</span>}
              </li>
            ))}
          </ul>
          <Link href="/workflows" className="mt-3 inline-block text-xs font-medium text-brand-700 hover:underline dark:text-brand-300">See results</Link>
        </div>
      )}
    </section>
  );
}
