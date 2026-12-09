import { describe, expect, it } from "vitest";
import { latestFailures } from "@/lib/needs-you";
import { dueLabel, normalizeDueOn, normalizeTodoTitle, sortTodos } from "@/lib/todos";

describe("normalizeTodoTitle", () => {
  it("flattens whitespace and rejects empty or overlong titles", () => {
    expect(normalizeTodoTitle("  Send Alex\nthe intro ")).toBe("Send Alex the intro");
    expect(normalizeTodoTitle("   ")).toBeNull();
    expect(normalizeTodoTitle(42)).toBeNull();
    expect(normalizeTodoTitle("x".repeat(201))).toBeNull();
  });
});

describe("normalizeDueOn", () => {
  it("accepts real dates only", () => {
    expect(normalizeDueOn("2026-12-31")).toBe("2026-12-31");
    expect(normalizeDueOn("2026-02-30")).toBeNull();
    expect(normalizeDueOn("tomorrow")).toBeNull();
    expect(normalizeDueOn("2026-12-31T10:00:00Z")).toBeNull();
  });
});

describe("sortTodos", () => {
  it("puts dated to-dos first, soonest first, then undated newest first", () => {
    const sorted = sortTodos([
      { id: "a", dueOn: null, createdAt: "2026-12-01" },
      { id: "b", dueOn: "2026-12-12", createdAt: "2026-12-02" },
      { id: "c", dueOn: null, createdAt: "2026-12-05" },
      { id: "d", dueOn: "2026-12-10", createdAt: "2026-12-03" },
    ]);
    expect(sorted.map((todo) => todo.id)).toEqual(["d", "b", "c", "a"]);
  });
});

describe("dueLabel", () => {
  it("says overdue, today and tomorrow, else a short date", () => {
    expect(dueLabel("2026-12-08", "2026-12-09")).toBe("Overdue");
    expect(dueLabel("2026-12-09", "2026-12-09")).toBe("Today");
    expect(dueLabel("2027-01-01", "2026-12-31")).toBe("Tomorrow");
    expect(dueLabel("2026-12-20", "2026-12-09", undefined, "en-US")).toBe("Dec 20");
    expect(dueLabel("2026-12-09", "2026-12-09", { overdue: "기한 지남", today: "오늘", tomorrow: "내일" })).toBe("오늘");
  });
});

describe("latestFailures", () => {
  const run = (id: string, status: string, startedAt: string, taskId?: string) => ({
    id, status, started_at: startedAt, metadata: taskId ? { scheduled_task_id: taskId } : null,
  });

  it("keeps a workflow only if its latest run failed", () => {
    const rows = [
      run("1", "failed", "2026-12-09T01:00:00Z", "digest"),
      run("2", "completed", "2026-12-09T02:00:00Z", "digest"),
      run("3", "completed", "2026-12-09T01:00:00Z", "news"),
      run("4", "timeout", "2026-12-09T03:00:00Z", "news"),
      run("5", "running", "2026-12-09T04:00:00Z", "report"),
      run("6", "failed", "2026-12-09T00:30:00Z"),
    ];
    expect(latestFailures(rows).map((row) => row.id)).toEqual(["4", "6"]);
  });
});
