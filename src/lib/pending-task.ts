/**
 * A task typed on the landing page before the visitor has an account.
 * It is kept in localStorage so it survives signup, email confirmation and
 * Google sign-in, and is picked up once by the chat page.
 */

const KEY = "hada:pending-task";
/** A task this fresh is sent straight away; an older one is only put back in the box. */
const SEND_WITHIN_MS = 30 * 60 * 1000;
/** After this the task is dropped. */
const KEEP_FOR_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_PENDING_TASK_LENGTH = 4000;

interface StoredTask {
  text: string;
  savedAt: number;
}

export interface PendingTask {
  text: string;
  /** True when the visitor pressed Start task recently enough to run it without asking again. */
  sendNow: boolean;
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function savePendingTask(text: string, now = Date.now()): void {
  const trimmed = text.trim().slice(0, MAX_PENDING_TASK_LENGTH);
  if (!trimmed) return;
  try {
    storage()?.setItem(KEY, JSON.stringify({ text: trimmed, savedAt: now } satisfies StoredTask));
  } catch {
    // Storage full or blocked: the visitor just retypes the task.
  }
}

function read(now: number): StoredTask | null {
  const raw = storage()?.getItem(KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredTask>;
    if (typeof parsed.text !== "string" || typeof parsed.savedAt !== "number") return null;
    if (!parsed.text.trim() || now - parsed.savedAt > KEEP_FOR_MS || parsed.savedAt > now + 60_000) return null;
    return { text: parsed.text, savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

/** The saved task's text, without removing it (for showing it on the signup page). */
export function peekPendingTask(now = Date.now()): string | null {
  return read(now)?.text ?? null;
}

/** Remove and return the saved task, so it is used once. */
export function takePendingTask(now = Date.now()): PendingTask | null {
  const task = read(now);
  try {
    storage()?.removeItem(KEY);
  } catch {
    // ignore
  }
  if (!task) return null;
  return { text: task.text, sendNow: now - task.savedAt <= SEND_WITHIN_MS };
}
