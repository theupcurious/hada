/** Shapes and helpers for the morning briefing on the chat home (GET /api/briefing). */

import { dueLabel } from "@/lib/todos";

export interface BriefingEvent {
  id: string;
  title: string;
  /** ISO start; null for all-day events. */
  start: string | null;
  allDay: boolean;
  link: string | null;
}

export interface BriefingEmail {
  id: string;
  from: string;
  subject: string;
}

export interface BriefingWorkflowResult {
  runId: string;
  title: string;
  status: string;
  finishedAt: string | null;
  preview: string;
}

export interface BriefingTodo {
  id: string;
  title: string;
  /** "YYYY-MM-DD", or null. */
  dueOn: string | null;
}

export interface Briefing {
  timezone: string;
  google: "connected" | "not_connected" | "error";
  /** null when Google isn't connected or the calendar couldn't be read. */
  events: BriefingEvent[] | null;
  /** null when Gmail isn't connected or couldn't be read. */
  emails: BriefingEmail[] | null;
  approvals: number;
  workflows: BriefingWorkflowResult[];
  /** Open to-dos, due-dated first (at most 5). */
  todos: BriefingTodo[];
}

function partsInZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
}

/** The UTC instants where today starts and ends in `timeZone` (invalid zones fall back to UTC). */
export function dayBoundsInZone(now: Date, timeZone: string): { start: Date; end: Date; timeZone: string } {
  let zone = timeZone;
  // Canonical name, e.g. a stored "SINGAPORE" becomes "Asia/Singapore".
  try { zone = new Intl.DateTimeFormat("en-US", { timeZone: zone }).resolvedOptions().timeZone; } catch { zone = "UTC"; }
  const local = partsInZone(now, zone);
  const asUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
  const offsetMs = asUtc - Math.floor(now.getTime() / 1000) * 1000;
  const start = new Date(Date.UTC(local.year, local.month - 1, local.day) - offsetMs);
  const end = new Date(Date.UTC(local.year, local.month - 1, local.day + 1) - offsetMs);
  return { start, end, timeZone: zone };
}

/** "Jane Doe <jane@x.com>" → "Jane Doe". */
export function senderName(from: string): string {
  const match = from.match(/^\s*"?([^"<]+?)"?\s*</);
  return (match?.[1] ?? from).trim();
}

/** Meetings that ended more than half an hour ago drop off the briefing. */
const PAST_EVENT_GRACE_MS = 30 * 60 * 1000;

/** Today's events still worth showing at `now` (all-day ones always are). */
export function upcomingEvents(events: BriefingEvent[], now: Date): BriefingEvent[] {
  const cutoff = now.getTime() - PAST_EVENT_GRACE_MS;
  return events.filter((event) => event.allDay || !event.start || Date.parse(event.start) >= cutoff);
}

/** "9:30 AM" in the user's zone; "All day" for all-day events. */
export function eventTime(iso: string | null, timeZone: string, locale?: string): string {
  if (!iso) return "All day";
  const options: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit", timeZone };
  try {
    return new Date(iso).toLocaleTimeString(locale, options);
  } catch {
    return new Date(iso).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  }
}

/** False when there's nothing to say: no Google data, approvals, workflow results or to-dos. */
export function briefingHasContent(briefing: Briefing): boolean {
  return briefing.events !== null || briefing.emails !== null || briefing.approvals > 0 || briefing.workflows.length > 0 || briefing.todos.length > 0;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * One sentence that says what matters first (times in `locale`, default the runtime's): the next meeting, then what's waiting. Null when there's nothing to report.
 */
export function briefingHeadline(briefing: Briefing, now: Date, locale?: string): string | null {
  const sentences: string[] = [];

  if (briefing.events !== null) {
    const upcoming = upcomingEvents(briefing.events, now);
    const next = upcoming.find((event) => !event.allDay && event.start && Date.parse(event.start) >= now.getTime());
    const inProgress = upcoming.find((event) => !event.allDay && event.start && Date.parse(event.start) < now.getTime());
    const allDay = upcoming.find((event) => event.allDay);
    if (next) sentences.push(`Your next meeting is ${next.title} at ${eventTime(next.start, briefing.timezone, locale)}.`);
    else if (inProgress) sentences.push(`${inProgress.title} is under way; nothing else is on your calendar today.`);
    else if (allDay) sentences.push(`Today: ${allDay.title}.`);
    else sentences.push("Nothing else on your calendar today.");
  }

  const waiting: string[] = [];
  const emails = briefing.emails?.length ?? 0;
  // The inbox query fetches at most 5, so 5 means "5 or more".
  if (emails > 0) waiting.push(emails >= 5 ? "5+ unread emails" : plural(emails, "unread email", "unread emails"));
  if (briefing.approvals > 0) waiting.push(plural(briefing.approvals, "approval", "approvals"));
  const failed = briefing.workflows.filter((run) => run.status !== "completed").length;
  if (failed > 0) waiting.push(plural(failed, "failed workflow", "failed workflows"));
  if (waiting.length) {
    const list = waiting.length === 1 ? waiting[0] : `${waiting.slice(0, -1).join(", ")} and ${waiting.at(-1)}`;
    const single = waiting.length === 1 && /^1 /.test(waiting[0]);
    sentences.push(`${list.charAt(0).toUpperCase()}${list.slice(1)} ${single ? "is" : "are"} waiting.`);
  }

  // To-dos due today or overdue, by the user's calendar date.
  const today = localDate(now, briefing.timezone);
  const due = briefing.todos.filter((todo) => todo.dueOn && todo.dueOn <= today).length;
  if (due > 0) sentences.push(due === 1 ? "1 to-do is due." : `${due} to-dos are due.`);

  return sentences.length ? sentences.join(" ") : null;
}

/** Next steps offered as one-click chips; each is sent to Hada as written. */
export function briefingSuggestions(briefing: Briefing, now: Date): string[] {
  const suggestions: string[] = [];
  if (briefing.events && upcomingEvents(briefing.events, now).some((event) => !event.allDay)) {
    suggestions.push("Prepare me for today's meetings");
  }
  if (briefing.emails?.length) suggestions.push("Triage my unread email and draft replies");
  if (briefing.workflows.some((run) => run.status !== "completed")) suggestions.push("Why did my workflow fail?");
  return suggestions;
}

/** Text from outside (titles, senders, subjects) with markdown and newlines neutralised. */
function plain(text: string, max = 90): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const cut = flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
  // Invisible word joiners around ":", "." and "@" stops GFM autolinking bare
  // URLs and emails (escapes don't: autolinks are found after they're resolved).
  return cut.replace(/([\\`*_[\]()<>#!|~])/g, "\\$1").replace(/([:.@])/g, "\u2060$1\u2060");
}

/** The briefing as the markdown body of the assistant message posted to General. */
export function briefingMarkdown(briefing: Briefing, now: Date, locale = "en-US"): string {
  const lines: string[] = [];
  const headline = briefingHeadline(briefing, now, locale);
  if (headline) lines.push(`**${plain(headline, 240)}**`, "");

  if (briefing.events !== null) {
    const upcoming = upcomingEvents(briefing.events, now);
    lines.push("**Today**");
    if (upcoming.length === 0) lines.push("Nothing else on your calendar today.");
    for (const event of upcoming.slice(0, 8)) {
      lines.push(`- **${eventTime(event.start, briefing.timezone, locale)}** ${plain(event.title)}`);
    }
    lines.push("");
  }

  if (briefing.emails !== null) {
    lines.push("**Unread since yesterday**");
    if (briefing.emails.length === 0) lines.push("Inbox is clear.");
    for (const email of briefing.emails) lines.push(`- **${plain(email.from, 40)}**: ${plain(email.subject)}`);
    lines.push("");
  }

  if (briefing.approvals > 0) {
    lines.push(`[${briefing.approvals === 1 ? "1 action is" : `${briefing.approvals} actions are`} waiting for your approval](/approvals)`, "");
  }

  if (briefing.todos.length > 0) {
    const today = localDate(now, briefing.timezone);
    lines.push("**To-dos**");
    for (const todo of briefing.todos) {
      lines.push(`- ${plain(todo.title)}${todo.dueOn ? ` (${dueLabel(todo.dueOn, today, undefined, locale)})` : ""}`);
    }
    lines.push("");
  }

  if (briefing.workflows.length > 0) {
    lines.push("**Workflows since yesterday**");
    for (const run of briefing.workflows) {
      const status = run.status === "completed" ? "" : run.status === "timeout" ? " (timed out)" : " (failed)";
      lines.push(`- ${plain(run.title)}${status}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

/** Local hour (0–23) of `now` in `timeZone`, falling back to UTC. */
export function localHour(now: Date, timeZone: string): number {
  try {
    return partsInZone(now, timeZone).hour;
  } catch {
    return now.getUTCHours();
  }
}

/** "2026-12-09": the calendar date of `now` in `timeZone`. */
export function localDate(now: Date, timeZone: string): string {
  const { year, month, day } = partsInZone(now, dayBoundsInZone(now, timeZone).timeZone);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
