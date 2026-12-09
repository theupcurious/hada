import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { ensureValidGoogleToken } from "@/lib/google/tokens";
import { listCalendarEvents } from "@/lib/google/calendar";
import { searchMessages } from "@/lib/google/gmail";
import { listPendingApprovals } from "@/lib/approvals-server";
import { dayBoundsInZone, senderName, type Briefing, type BriefingEvent, type BriefingWorkflowResult } from "@/lib/briefing";

export const dynamic = "force-dynamic";

/** Unread inbox mail from the last day, skipping promotions and social. */
const INBOX_QUERY = "is:unread in:inbox newer_than:1d -category:promotions -category:social";

/**
 * The morning briefing on the chat home: today's calendar, unread mail,
 * approvals waiting, and workflow results from the last day. Each part fails
 * on its own, so a Google outage still shows approvals and workflows.
 */
export async function GET() {
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: profile } = await supabase.from("users").select("settings").eq("id", user.id).maybeSingle();
  const zone = (profile?.settings as { timezone?: unknown } | null)?.timezone;
  const { start, end, timeZone } = dayBoundsInZone(new Date(), typeof zone === "string" && zone ? zone : "UTC");

  const token = await ensureValidGoogleToken(user.id, supabase).catch(() => null);

  const [events, emails, approvals, workflows] = await Promise.all([
    token
      ? listCalendarEvents(token, { timeMin: start.toISOString(), timeMax: end.toISOString(), maxResults: 10 })
        .then((items): BriefingEvent[] => items.map((item) => {
          const startAt = item.start as { dateTime?: string; date?: string };
          return {
            id: item.id,
            title: item.summary || "(No title)",
            start: startAt.dateTime ?? null,
            allDay: !startAt.dateTime,
            link: (item as { htmlLink?: string }).htmlLink ?? null,
          };
        }))
        .catch(() => null)
      : Promise.resolve(null),
    token
      ? searchMessages(token, INBOX_QUERY, 5)
        .then((items) => items.map((item) => ({ id: item.id, from: senderName(item.from ?? ""), subject: item.subject || "(No subject)" })))
        .catch(() => null)
      : Promise.resolve(null),
    listPendingApprovals(supabase, user.id).then((items) => items.length).catch(() => 0),
    loadWorkflowResults(supabase, user.id).catch(() => []),
  ]);

  const briefing: Briefing = {
    timezone: timeZone,
    google: token ? (events === null && emails === null ? "error" : "connected") : "not_connected",
    events,
    emails,
    approvals,
    workflows,
  };
  return NextResponse.json(briefing, { headers: { "Cache-Control": "no-store" } });
}

async function loadWorkflowResults(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<BriefingWorkflowResult[]> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: runs } = await supabase
    .from("agent_runs")
    .select("id, status, finished_at, output_preview, metadata")
    .eq("user_id", userId)
    .eq("source", "scheduled")
    .neq("status", "running")
    .gte("started_at", since)
    .order("started_at", { ascending: false })
    .limit(3);
  const rows = (runs ?? []) as Array<{ id: string; status: string; finished_at: string | null; output_preview: string | null; metadata: Record<string, unknown> | null }>;
  if (!rows.length) return [];

  const taskIds = [...new Set(rows.map((row) => row.metadata?.scheduled_task_id).filter((id): id is string => typeof id === "string"))];
  const titles = new Map<string, string>();
  if (taskIds.length) {
    const { data: tasks } = await supabase.from("scheduled_tasks").select("id, description").in("id", taskIds);
    for (const task of (tasks ?? []) as Array<{ id: string; description: string }>) titles.set(task.id, task.description);
  }

  return rows.map((row) => {
    const taskId = typeof row.metadata?.scheduled_task_id === "string" ? row.metadata.scheduled_task_id : null;
    const title = (taskId && titles.get(taskId)) || "Workflow";
    return {
      runId: row.id,
      title: title.length > 80 ? `${title.slice(0, 79)}…` : title,
      status: row.status,
      finishedAt: row.finished_at,
      preview: (row.output_preview ?? "").replace(/\s+/g, " ").trim().slice(0, 160),
    };
  });
}
