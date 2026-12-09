/** Shapes and helpers for the morning briefing on the chat home (GET /api/briefing). */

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

export interface Briefing {
  timezone: string;
  google: "connected" | "not_connected" | "error";
  /** null when Google isn't connected or the calendar couldn't be read. */
  events: BriefingEvent[] | null;
  /** null when Gmail isn't connected or couldn't be read. */
  emails: BriefingEmail[] | null;
  approvals: number;
  workflows: BriefingWorkflowResult[];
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
