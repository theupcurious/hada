import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActiveRun } from "@/lib/active-runs";

export const dynamic = "force-dynamic";

/** Runs still going after this long are treated as stuck and left out. */
const STALE_AFTER_MS = 30 * 60 * 1000;

/** What Hada is working on right now: running agent runs plus queued background jobs. */
export async function GET() {
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const since = new Date(Date.now() - STALE_AFTER_MS).toISOString();
  const [{ data: runs }, { data: jobs }, { data: conversations }] = await Promise.all([
    supabase.from("agent_runs").select("id, conversation_id, source, started_at, input_preview")
      .eq("user_id", user.id).eq("status", "running").gte("started_at", since)
      .order("started_at", { ascending: false }).limit(5),
    supabase.from("background_jobs").select("id, conversation_id, created_at, request_text")
      .eq("user_id", user.id).eq("status", "queued").gte("created_at", since)
      .order("created_at", { ascending: false }).limit(5),
    supabase.from("conversations").select("id, project_id").eq("user_id", user.id),
  ]);

  const projectOf = new Map(((conversations ?? []) as Array<{ id: string; project_id: string | null }>).map((row) => [row.id, row.project_id]));
  const chatHref = (conversationId: string | null) => {
    const projectId = conversationId ? projectOf.get(conversationId) : null;
    return projectId ? `/chat?project=${encodeURIComponent(projectId)}` : "/chat";
  };

  const active: ActiveRun[] = [
    ...((runs ?? []) as Array<{ id: string; conversation_id: string | null; source: string; started_at: string; input_preview: string | null }>).map((run) => ({
      id: run.id,
      label: (run.input_preview ?? "").replace(/\s+/g, " ").trim().slice(0, 80) || (run.source === "scheduled" ? "Workflow" : "Task"),
      source: run.source,
      startedAt: run.started_at,
      href: run.source === "scheduled" ? "/workflows" : run.source === "telegram" ? "/activity" : chatHref(run.conversation_id),
    })),
    ...((jobs ?? []) as Array<{ id: string; conversation_id: string; created_at: string; request_text: string }>).map((job) => ({
      id: job.id,
      label: job.request_text.replace(/\s+/g, " ").trim().slice(0, 80) || "Queued task",
      source: "web",
      startedAt: job.created_at,
      href: chatHref(job.conversation_id),
    })),
  ];

  return NextResponse.json({ active }, { headers: { "Cache-Control": "no-store" } });
}
