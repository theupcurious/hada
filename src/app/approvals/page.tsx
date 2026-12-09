"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ActionApprovalCard } from "@/components/chat/action-approval-card";
import { formatUpdated } from "@/components/docs/docs-table";
import { APPROVALS_CHANGED_EVENT, type PendingApproval } from "@/lib/approvals";

const SOURCE_LABEL: Record<string, string> = { web: "Chat", telegram: "Telegram", scheduled: "Workflow", cron: "Workflow" };

type LoadState = { kind: "loading" } | { kind: "error" } | { kind: "ready"; approvals: PendingApproval[] };

export default function ApprovalsPage() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [results, setResults] = useState<Array<{ id: string; text: string; ok: boolean }>>([]);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/approvals", { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const data = (await response.json()) as { approvals?: PendingApproval[] };
      setState({ kind: "ready", approvals: data.approvals ?? [] });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const decide = async (approval: PendingApproval, decision: "approve" | "reject", editedArgs?: Record<string, unknown>) => {
    const response = await fetch("/api/chat/confirm-action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId: approval.messageId, decision, ...(editedArgs ? { editedArgs } : {}) }),
    });
    const payload = (await response.json().catch(() => ({}))) as { status?: string; error?: string; message?: { content?: string } };
    if (!response.ok && response.status !== 409) throw new Error(payload.error || "Failed");
    setResults((current) => [
      { id: approval.messageId, ok: response.ok && payload.status !== "error", text: payload.message?.content ?? payload.error ?? "Done." },
      ...current,
    ]);
    setState((current) => current.kind === "ready"
      ? { kind: "ready", approvals: current.approvals.filter((item) => item.messageId !== approval.messageId) }
      : current);
    window.dispatchEvent(new Event(APPROVALS_CHANGED_EVENT));
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-8">
      <div>
        <h1 className="font-display text-[1.75rem] font-semibold leading-tight tracking-[-0.01em] text-zinc-950 dark:text-zinc-50">Approvals</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Actions Hada prepared in chat, on Telegram or in a workflow, waiting for your OK.{" "}
          <Link href="/settings?tab=permissions" className="text-brand-700 underline-offset-2 hover:underline dark:text-brand-300">Change what needs approval</Link>
        </p>
      </div>

      {results.length > 0 && (
        <ul aria-live="polite" className="flex flex-col gap-2">
          {results.map((result) => (
            <li key={result.id} className={result.ok
              ? "rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"}>
              {result.text}
            </li>
          ))}
        </ul>
      )}

      {state.kind === "loading" && (
        <div className="flex flex-col gap-3" aria-hidden>
          {[0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60" />)}
        </div>
      )}
      {state.kind === "error" && (
        <p role="alert" className="text-sm text-zinc-600 dark:text-zinc-400">
          Approvals couldn’t be loaded. <button type="button" onClick={() => void load()} className="underline">Try again</button>
        </p>
      )}
      {state.kind === "ready" && state.approvals.length === 0 && (
        <div className="rounded-lg border border-dashed border-zinc-300 px-6 py-12 text-center dark:border-zinc-700">
          <p className="font-medium text-zinc-800 dark:text-zinc-200">Nothing waiting</p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">When Hada prepares an email or another action that needs your OK, it shows up here.</p>
        </div>
      )}
      {state.kind === "ready" && state.approvals.map((approval) => (
        <section key={approval.messageId} aria-label={`Approval from ${SOURCE_LABEL[approval.source] ?? "Hada"}`} className="flex flex-col gap-2">
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-600 dark:text-zinc-400">
            <span className="font-medium text-zinc-800 dark:text-zinc-200">{SOURCE_LABEL[approval.source] ?? "Hada"}</span>
            <span aria-hidden>·</span>
            <span>{approval.space?.name ?? "General"}</span>
            <span aria-hidden>·</span>
            <time dateTime={approval.createdAt} className="tabular-nums">{formatUpdated(approval.createdAt)}</time>
          </p>
          <ActionApprovalCard
            functionName={approval.toolName}
            args={approval.args}
            onDecision={(decision, editedArgs) => decide(approval, decision, editedArgs)}
          />
        </section>
      ))}
    </main>
  );
}
