import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { peekPendingTask, savePendingTask, takePendingTask } from "@/lib/pending-task";

const MINUTE = 60 * 1000;

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() { return items.size; },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (key) => { items.delete(key); },
    setItem: (key, value) => { items.set(key, String(value)); },
  };
}

beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
afterEach(() => vi.unstubAllGlobals());

describe("pending task", () => {
  it("is used once and sent straight away when fresh", () => {
    savePendingTask("  Research solid-state batteries  ", 1_000);
    expect(peekPendingTask(1_000 + MINUTE)).toBe("Research solid-state batteries");
    expect(takePendingTask(1_000 + MINUTE)).toEqual({ text: "Research solid-state batteries", sendNow: true });
    expect(takePendingTask(1_000 + MINUTE)).toBeNull();
  });

  it("is only put back in the box after half an hour, and dropped after a week", () => {
    savePendingTask("Plan my week", 0);
    expect(takePendingTask(45 * MINUTE)).toEqual({ text: "Plan my week", sendNow: false });

    savePendingTask("Plan my week", 0);
    expect(takePendingTask(8 * 24 * 60 * MINUTE)).toBeNull();
  });

  it("ignores empty tasks and malformed storage", () => {
    savePendingTask("   ");
    expect(peekPendingTask()).toBeNull();
    window.localStorage.setItem("hada:pending-task", "{not json");
    expect(takePendingTask()).toBeNull();
  });
});
