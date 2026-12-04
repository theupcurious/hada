"use client";

import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import type { TraceEvent } from "@/lib/chat/types";
import type { ToolStatusPill } from "@/lib/chat/tool-status";
import { getToolLabel } from "@/lib/chat/tool-labels";
import { cn } from "@/lib/utils";

export interface WorkLogStep {
  id: string;
  label: string;
  detail?: string;
  status: "running" | "done" | "error";
  /** Done, but some of its calls failed (shown with a warning tint). */
  partial?: boolean;
}

/** Tool ids whose pills duplicate a tool row; the rest (thinking, drafting…) are phases. */
function isPhasePill(pill: ToolStatusPill, traces: readonly TraceEvent[]): boolean {
  return !traces.some((trace) => trace.name === pill.id);
}

function argSummary(trace: TraceEvent): string | undefined {
  const query = trace.args.query ?? trace.args.q ?? trace.args.title ?? trace.args.url;
  if (typeof query !== "string" || !query.trim()) return undefined;
  const text = query.trim().replace(/^https?:\/\/(www\.)?/, "");
  return text.length > 48 ? `${text.slice(0, 47)}…` : text;
}

/** The tool's own error text, if its JSON result carries one. */
export function traceErrorReason(trace: TraceEvent): string | undefined {
  if (trace.status !== "error" || !trace.result) return undefined;
  try {
    const parsed = JSON.parse(trace.result) as { error?: unknown };
    return typeof parsed.error === "string" && parsed.error.trim() ? parsed.error.trim() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Collapse the trace stream into readable steps: consecutive calls to the same
 * tool become one row ("Read 4 sources"), delegated sub-agent calls are folded
 * into their parent, and each row is running until every call in it finishes.
 * A row only shows as failed when every call in it failed; a partial failure
 * ("Read 3 of 4 sources") stays done and names what went wrong in its detail.
 */
export function buildWorkLogSteps(traces: readonly TraceEvent[]): WorkLogStep[] {
  const steps: Array<{ id: string; name: string; detail?: string; calls: TraceEvent[] }> = [];
  for (const trace of traces) {
    if (trace.agentName) continue;
    const last = steps[steps.length - 1];
    if (last && last.name === trace.name) {
      last.calls.push(trace);
      continue;
    }
    steps.push({ id: trace.callId, name: trace.name, detail: argSummary(trace), calls: [trace] });
  }

  return steps.map(({ id, name, detail, calls }) => {
    const count = calls.length;
    const failed = calls.filter((call) => call.status === "error");
    const running = calls.some((call) => call.status === "running");
    const status: WorkLogStep["status"] = running ? "running" : failed.length === count ? "error" : "done";
    const reason = failed.map(traceErrorReason).find(Boolean);
    const partial = status === "done" && failed.length > 0 ? true : undefined;
    const failureDetail = failed.length
      ? count > 1
        ? `${failed.length} couldn't be opened${reason ? ` — ${reason}` : ""}`
        : reason
      : undefined;

    if (name === "web_fetch" && count > 1) {
      const ok = count - failed.length;
      const label = running
        ? `Reading ${count} sources`
        : failed.length && ok > 0
          ? `Read ${ok} of ${count} sources`
          : failed.length
            ? `Couldn't read ${count} sources`
            : `Read ${count} sources`;
      return { id, status, partial, label, detail: running ? undefined : failureDetail };
    }

    const label = getToolLabel(name);
    const text = running ? label.present : label.past;
    if (count > 1) {
      return { id, status, partial, label: `${text} (${count}×)`, detail: running ? undefined : failureDetail };
    }
    return { id, status, partial, label: text, detail: failureDetail ?? detail };
  });
}

/**
 * Live "work log" shown while Hada is working: one row per step with a check,
 * a pulsing dot on the current one, and the current phase (thinking, drafting)
 * as the last row.
 */
export function WorkLog({ traces, pills }: { traces: readonly TraceEvent[]; pills: readonly ToolStatusPill[] }) {
  const steps = buildWorkLogSteps(traces);
  const phase = pills.find((pill) => isPhasePill(pill, traces));
  const anyRunning = steps.some((step) => step.status === "running");
  const rows: WorkLogStep[] = phase && !anyRunning
    ? [...steps, { id: `phase-${phase.id}`, label: phase.label.replace(/\.\.\.$|…$/, ""), status: "running" }]
    : steps;

  if (!rows.length) return null;
  const finished = rows.filter((step) => step.status !== "running").length;

  return (
    <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
    <div className="flex items-center justify-between border-b border-zinc-100 px-3.5 py-2 text-xs dark:border-zinc-800">
      <span className="font-semibold text-zinc-800 dark:text-zinc-200">Work log</span>
      <span className="tabular-nums text-zinc-500 dark:text-zinc-400">{finished} of {rows.length} steps</span>
    </div>
    <ol aria-live="polite" aria-label="What Hada is doing" className="px-3.5 py-1">
      {rows.map((step) => (
        <motion.li
          key={step.id}
          layout="position"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
          className={cn(
            "flex min-h-8 items-center gap-3 text-[13px]",
            step.status === "running" ? "font-medium text-zinc-950 dark:text-zinc-50" : "text-zinc-600 dark:text-zinc-400",
          )}
        >
          <span className="flex w-4 shrink-0 justify-center" aria-hidden>
            {step.status === "running" ? (
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500 dark:bg-brand-400" />
            ) : step.status === "error" ? (
              <X className="h-3.5 w-3.5 text-red-500" />
            ) : (
              <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 28 }}>
                <Check className={cn("h-3.5 w-3.5", step.partial ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400")} strokeWidth={2.5} />
              </motion.span>
            )}
          </span>
          <span className="min-w-0 shrink-0">{step.label}</span>
          {step.detail ? <span title={step.detail} className="min-w-0 flex-1 truncate text-xs font-normal text-zinc-500 dark:text-zinc-400">{step.detail}</span> : null}
          <span className="sr-only">{step.status === "running" ? "in progress" : step.status === "error" ? "failed" : "done"}</span>
        </motion.li>
      ))}
    </ol>
    </div>
  );
}
