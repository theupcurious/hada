/** To-dos shown under "Needs you" in the sidebar and in the morning briefing. */

/** Window event fired after a to-do is added, completed or reopened, so lists reload. */
export const TODOS_CHANGED_EVENT = "hada:todos-changed";

export const MAX_TODO_TITLE = 200;

export interface TodoItem {
  id: string;
  title: string;
  /** "YYYY-MM-DD", or null. */
  dueOn: string | null;
  /** The Space it was added in; null = General. */
  projectId: string | null;
  completedAt: string | null;
  createdAt: string;
}

/** One line, trimmed; null if empty or too long to be a to-do. */
export function normalizeTodoTitle(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const title = value.replace(/\s+/g, " ").trim();
  return title && title.length <= MAX_TODO_TITLE ? title : null;
}

/** A real calendar date as "YYYY-MM-DD", else null. */
export function normalizeDueOn(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const date = value.trim();
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}

/** Overdue and due-dated first (soonest first), then undated, newest first. */
export function sortTodos<T extends Pick<TodoItem, "dueOn" | "createdAt">>(todos: readonly T[]): T[] {
  return [...todos].sort((a, b) => {
    if (a.dueOn && b.dueOn) return a.dueOn.localeCompare(b.dueOn) || b.createdAt.localeCompare(a.createdAt);
    if (a.dueOn) return -1;
    if (b.dueOn) return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export interface DueWords {
  overdue: string;
  today: string;
  tomorrow: string;
}

const ENGLISH_DUE_WORDS: DueWords = { overdue: "Overdue", today: "Today", tomorrow: "Tomorrow" };

/** "Overdue", "Today", "Tomorrow", or a short date like "Dec 12", relative to `today` ("YYYY-MM-DD"). */
export function dueLabel(dueOn: string, today: string, words: DueWords = ENGLISH_DUE_WORDS, locale?: string): string {
  if (dueOn < today) return words.overdue;
  if (dueOn === today) return words.today;
  const tomorrow = new Date(`${today}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (dueOn === tomorrow.toISOString().slice(0, 10)) return words.tomorrow;
  return new Date(`${dueOn}T00:00:00Z`).toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" });
}

/** The browser's local date as "YYYY-MM-DD". */
export function localToday(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
