import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { latestFailures, type FailedWorkflow, type NeedsYou, type WorkflowRunRow } from "@/lib/needs-you";
import { listOpenTodos } from "@/lib/todos-server";

export const dynamic = "force-dynamic";

const FAILED_WITHIN_MS = 24 * 60 * 60 * 1000;

/** Open to-dos and workflows that failed in the last day. Database only, so cheap enough for every page's sidebar. */
export async function GET() {
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const since = new Date(Date.now() - FAILED_WITHIN_MS).toISOString();
  const [todos, { data: runs }] = await Promise.all([
    listOpenTodos(supabase, user.id, 20),
    supabase.from("agent_runs").select("id, status, started_at, metadata")
      .eq("user_id", user.id).eq("source", "scheduled").gte("started_at", since)
      .order("started_at", { ascending: false }).limit(50),
  ]);

  const failures = latestFailures((runs ?? []) as WorkflowRunRow[]).slice(0, 5);
  const taskIds = [...new Set(failures.map((run) => run.metadata?.scheduled_task_id).filter((id): id is string => typeof id === "string"))];
  const titles = new Map<string, string>();
  if (taskIds.length) {
    const { data: tasks } = await supabase.from("scheduled_tasks").select("id, description").eq("user_id", user.id).in("id", taskIds);
    for (const task of (tasks ?? []) as Array<{ id: string; description: string }>) titles.set(task.id, task.description);
  }
  const failedWorkflows: FailedWorkflow[] = failures.map((run) => {
    const taskId = typeof run.metadata?.scheduled_task_id === "string" ? run.metadata.scheduled_task_id : null;
    const title = ((taskId && titles.get(taskId)) || "Workflow").replace(/\s+/g, " ").trim();
    return { runId: run.id, title: title.length > 80 ? `${title.slice(0, 79)}…` : title, status: run.status };
  });

  const body: NeedsYou = { todos, failedWorkflows };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
