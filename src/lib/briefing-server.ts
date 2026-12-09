import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureValidGoogleToken } from "@/lib/google/tokens";
import { listCalendarEvents } from "@/lib/google/calendar";
import { searchMessages } from "@/lib/google/gmail";
import { listPendingApprovals } from "@/lib/approvals-server";
import { listOpenTodos } from "@/lib/todos-server";
import { getOrCreateConversation, saveMessage } from "@/lib/db/conversations";
import {
  briefingHasContent,
  briefingMarkdown,
  briefingSuggestions,
  dayBoundsInZone,
  localDate,
  localHour,
  senderName,
  type Briefing,
  type BriefingEvent,
  type BriefingWorkflowResult,
} from "@/lib/briefing";

/** Unread inbox mail from the last day, skipping promotions and social. */
const INBOX_QUERY = "is:unread in:inbox newer_than:1d -category:promotions -category:social";

/** Local hours in which the morning briefing may be posted (07:00–10:59). */
const POST_FROM_HOUR = 7;
const POST_UNTIL_HOUR = 11;
/** Only users active this recently get a briefing posted. */
const ACTIVE_WITHIN_MS = 14 * 24 * 60 * 60 * 1000;

function zoneFromSettings(settings: unknown): string {
  const zone = (settings as { timezone?: unknown } | null)?.timezone;
  return typeof zone === "string" && zone ? zone : "UTC";
}

/**
 * Today's calendar, unread mail, approvals waiting, workflow results from
 * the last day and open to-dos. Every query is scoped to `userId`, so this is safe with the
 * admin client. Each part fails on its own.
 */
export async function buildBriefing(supabase: SupabaseClient, userId: string, now: Date, rawZone?: string): Promise<Briefing> {
  let zoneSetting = rawZone;
  if (zoneSetting === undefined) {
    const { data: profile } = await supabase.from("users").select("settings").eq("id", userId).maybeSingle();
    zoneSetting = zoneFromSettings(profile?.settings);
  }
  const { start, end, timeZone } = dayBoundsInZone(now, zoneSetting);

  const token = await ensureValidGoogleToken(userId, supabase).catch(() => null);

  const [events, emails, approvals, workflows, todos] = await Promise.all([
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
    listPendingApprovals(supabase, userId).then((items) => items.length).catch(() => 0),
    loadWorkflowResults(supabase, userId, now).catch(() => []),
    listOpenTodos(supabase, userId, 5).catch(() => []),
  ]);

  return {
    timezone: timeZone,
    google: token ? (events === null && emails === null ? "error" : "connected") : "not_connected",
    events,
    emails,
    approvals,
    workflows,
    todos: todos.map((todo) => ({ id: todo.id, title: todo.title, dueOn: todo.dueOn })),
  };
}

async function loadWorkflowResults(supabase: SupabaseClient, userId: string, now: Date): Promise<BriefingWorkflowResult[]> {
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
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
    const { data: tasks } = await supabase.from("scheduled_tasks").select("id, description").eq("user_id", userId).in("id", taskIds);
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

/**
 * Post today's briefing into each recently active user's General thread, once
 * per local day, on the first cron tick between 07:00 and 11:00 their time.
 * Each (user, day) is claimed in briefing_posts first, so a briefing the user
 * deleted isn't posted again, overlapping ticks can't double-post, and users
 * with nothing to report aren't retried every tick. Built from a template (no
 * model call, no quota). At most `limit` users are handled per tick; later
 * ticks pick up the rest. Runs after workflows in the cron request, so a slow
 * tick may leave some for the next one.
 */
export async function postMorningBriefings(admin: SupabaseClient, now: Date, limit = 10): Promise<number> {
  const since = new Date(now.getTime() - ACTIVE_WITHIN_MS).toISOString();
  const { data: recentRuns } = await admin.from("agent_runs").select("user_id").gte("started_at", since).limit(5000);
  const userIds = [...new Set(((recentRuns ?? []) as Array<{ user_id: string }>).map((row) => row.user_id))];
  if (!userIds.length) return 0;

  const { data: users } = await admin.from("users").select("id, settings").in("id", userIds);
  const due = ((users ?? []) as Array<{ id: string; settings: unknown }>)
    .map((user) => {
      const zone = zoneFromSettings(user.settings);
      return { id: user.id, zone, day: localDate(now, zone), hour: localHour(now, dayBoundsInZone(now, zone).timeZone) };
    })
    .filter(({ hour }) => hour >= POST_FROM_HOUR && hour < POST_UNTIL_HOUR);
  if (!due.length) return 0;

  // Skip anyone already handled today (local days differ, so match per user).
  const { data: claimed, error: claimedError } = await admin
    .from("briefing_posts")
    .select("user_id, day")
    .in("user_id", due.map((user) => user.id))
    .in("day", [...new Set(due.map((user) => user.day))]);
  if (claimedError) {
    // Most likely migration 027 hasn't been applied; post nothing rather than risk repeats.
    console.error("Morning briefings skipped: can't read briefing_posts", claimedError.message);
    return 0;
  }
  const done = new Set(((claimed ?? []) as Array<{ user_id: string; day: string }>).map((row) => `${row.user_id}:${row.day}`));

  let posted = 0;
  for (const user of due.filter((candidate) => !done.has(`${candidate.id}:${candidate.day}`)).slice(0, limit)) {
    try {
      const { data: claim, error: claimError } = await admin
        .from("briefing_posts")
        .upsert({ user_id: user.id, day: user.day }, { onConflict: "user_id,day", ignoreDuplicates: true })
        .select("user_id");
      if (claimError || !claim?.length) continue; // another tick got there first

      const briefing = await buildBriefing(admin, user.id, now, user.zone);
      if (!briefingHasContent(briefing)) continue;

      const conversation = await getOrCreateConversation(admin, user.id, null);
      await saveMessage(admin, conversation.id, "assistant", briefingMarkdown(briefing, now), {
        source: "scheduled",
        type: "briefing",
        followUpSuggestions: briefingSuggestions(briefing, now),
      });
      posted += 1;
    } catch (error) {
      console.error("Morning briefing failed", user.id, error);
    }
  }
  return posted;
}
