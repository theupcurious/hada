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

/**
 * Collapse the trace stream into readable steps: consecutive calls to the same
 * tool become one row ("Read 4 sources"), delegated sub-agent calls are folded
 * into their parent, and each row is running until every call in it finishes.
 */
export function buildWorkLogSteps(traces: readonly TraceEvent[]): WorkLogStep[] {
  const steps: Array<WorkLogStep & { name: string; count: number }> = [];
  for (const trace of traces) {
    if (trace.agentName) continue;
    const last = steps[steps.length - 1];
    if (last && last.name === trace.name) {
      last.count += 1;
      if (trace.status === "running") last.status = "running";
      else if (trace.status === "error" && last.status !== "running") last.status = "error";
      continue;
    }
    steps.push({ id: trace.callId, name: trace.name, count: 1, status: trace.status, label: "", detail: argSummary(trace) });
  }
  return steps.map(({ name, count, ...step }) => {
    const label = getToolLabel(name);
    if (name === "web_fetch" && count > 1) {
      return { ...step, label: step.status === "running" ? `Reading ${count} sources` : `Read ${count} sources`, detail: undefined };
    }
    const text = step.status === "running" ? label.present : label.past;
    return { ...step, label: count > 1 ? `${text} (${count}×)` : text, detail: count > 1 ? undefined : step.detail };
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

  return (
    <ol aria-live="polite" aria-label="What Hada is doing" className="border-y border-zinc-200 py-1 dark:border-zinc-800">
      {rows.map((step) => (
        <motion.li
          key={step.id}
          layout="position"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
          className={cn(
            "flex min-h-8 items-center gap-3 text-sm",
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
                <Check className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" strokeWidth={2.5} />
              </motion.span>
            )}
          </span>
          <span className="min-w-0 shrink-0">{step.label}</span>
          {step.detail ? <span className="min-w-0 flex-1 truncate text-xs font-normal text-zinc-500 dark:text-zinc-400">{step.detail}</span> : null}
          <span className="sr-only">{step.status === "running" ? "in progress" : step.status === "error" ? "failed" : "done"}</span>
        </motion.li>
      ))}
    </ol>
  );
}
