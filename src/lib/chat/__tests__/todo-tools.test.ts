import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAddTodoTool, createCompleteTodoTool } from "@/lib/chat/tools/todos";
import { checkPermission, DEFAULT_POLICY } from "@/lib/chat/tool-permissions";
import type { ToolContext } from "@/lib/chat/tools/types";

/** A chainable query stub that records calls and resolves to `result`. */
function stubSupabase(result: { data: unknown; error: unknown }) {
  const calls: Array<[string, unknown[]]> = [];
  const query: Record<string, unknown> = {};
  for (const method of ["insert", "update", "select", "eq", "is", "single"]) {
    query[method] = (...args: unknown[]) => { calls.push([method, args]); return query; };
  }
  query.then = (resolve: (value: unknown) => void) => resolve(result);
  const supabase = { from: vi.fn(() => query) } as unknown as SupabaseClient;
  return { supabase, calls };
}

function context(supabase: SupabaseClient): ToolContext {
  return { userId: "user-1", source: "telegram", supabase, projectId: "space-1" };
}

describe("add_todo", () => {
  it("saves the to-do for this user in the current Space", async () => {
    const { supabase, calls } = stubSupabase({ data: { id: "todo-1" }, error: null });
    const result = JSON.parse(await createAddTodoTool(context(supabase)).execute({ title: " Send Alex  the intro ", due_on: "2026-12-12" }));
    expect(result).toEqual({ success: true, id: "todo-1", title: "Send Alex the intro", due_on: "2026-12-12" });
    expect(calls.find(([method]) => method === "insert")?.[1][0]).toEqual({
      user_id: "user-1", project_id: "space-1", title: "Send Alex the intro", due_on: "2026-12-12", source: "telegram",
    });
  });

  it("rejects a bad date and says so when the table isn't there yet", async () => {
    const bad = JSON.parse(await createAddTodoTool(context(stubSupabase({ data: null, error: null }).supabase)).execute({ title: "x", due_on: "next week" }));
    expect(bad.success).toBe(false);
    const missing = JSON.parse(await createAddTodoTool(context(stubSupabase({ data: null, error: { code: "PGRST205", message: "nope" } }).supabase)).execute({ title: "x" }));
    expect(missing).toEqual({ success: false, error: "To-dos aren't set up yet on this server." });
  });

  it("asks first once outside content has been read this turn", () => {
    expect(checkPermission(DEFAULT_POLICY, "add_todo", "low", 0)).toBe("allow");
    expect(checkPermission(DEFAULT_POLICY, "add_todo", "low", 0, { untrustedContentSeen: true })).toBe("confirm");
  });
});

describe("complete_todo", () => {
  it("only touches the user's own open to-do", async () => {
    const { supabase, calls } = stubSupabase({ data: [{ title: "Send Alex the intro" }], error: null });
    const result = JSON.parse(await createCompleteTodoTool(context(supabase)).execute({ id: "8d3e2c1a-0b4f-4c6e-9a7d-1f2e3d4c5b6a" }));
    expect(result).toEqual({ success: true, title: "Send Alex the intro" });
    expect(calls).toContainEqual(["eq", ["user_id", "user-1"]]);
    expect(calls).toContainEqual(["is", ["completed_at", null]]);
  });

  it("refuses ids that aren't ids", async () => {
    const result = JSON.parse(await createCompleteTodoTool(context(stubSupabase({ data: [], error: null }).supabase)).execute({ id: "Send Alex the intro" }));
    expect(result.success).toBe(false);
  });
});
