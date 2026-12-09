import type { TodoItem } from "@/lib/todos";

/** A workflow whose latest run in the last day didn't complete. */
export interface FailedWorkflow {
  runId: string;
  title: string;
  status: string;
}

/** GET /api/needs-you: what the sidebar's "Needs you" section lists besides approvals and running tasks. */
export interface NeedsYou {
  todos: TodoItem[];
  failedWorkflows: FailedWorkflow[];
}

export interface WorkflowRunRow {
  id: string;
  status: string;
  started_at: string;
  metadata: Record<string, unknown> | null;
}

/**
 * Runs whose workflow's most recent run (in `rows`) failed or timed out. A
 * workflow that failed and then succeeded drops out; runs without a workflow
 * id are treated as their own workflow.
 */
export function latestFailures(rows: readonly WorkflowRunRow[]): WorkflowRunRow[] {
  const latest = new Map<string, WorkflowRunRow>();
  for (const row of rows) {
    const taskId = typeof row.metadata?.scheduled_task_id === "string" ? row.metadata.scheduled_task_id : `run:${row.id}`;
    const current = latest.get(taskId);
    if (!current || row.started_at > current.started_at) latest.set(taskId, row);
  }
  return [...latest.values()]
    .filter((row) => row.status !== "completed" && row.status !== "running")
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
}
