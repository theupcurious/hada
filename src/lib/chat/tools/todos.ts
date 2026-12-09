import type { AgentTool } from "@/lib/chat/agent-loop";
import type { ToolContext } from "@/lib/chat/tools/types";
import type { ToolManifest } from "@/lib/chat/tools/tool-registry";
import { MAX_TODO_TITLE, normalizeDueOn, normalizeTodoTitle } from "@/lib/todos";
import { listOpenTodos } from "@/lib/todos-server";

const NOT_SET_UP = "To-dos aren't set up yet on this server.";

/** Postgres "relation does not exist" / PostgREST "table not in schema cache". */
function missingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export const addTodoManifest: ToolManifest = {
  name: "add_todo",
  displayName: "Add To-do",
  description:
    "Add an item to the user's to-do list, shown in their sidebar and morning briefing. Use when the user mentions something they need to do with no exact time (\"remind me to send Alex the intro\", \"I need to renew my passport\"). For something that should run or ping them at a specific time, use schedule_task instead.",
  category: "system",
  riskLevel: "low",
  parameters: {
    type: "object",
    properties: {
      title: {
        type: "string",
        description: `Short imperative line, under ${MAX_TODO_TITLE} characters, e.g. "Send Alex the promised intro".`,
      },
      due_on: {
        type: "string",
        description: "Optional due date in the user's time zone, YYYY-MM-DD. Leave out when no day was mentioned.",
      },
    },
    required: ["title"],
  },
};

export const listTodosManifest: ToolManifest = {
  name: "list_todos",
  displayName: "List To-dos",
  description: "List the user's open to-dos with their ids and due dates.",
  category: "system",
  riskLevel: "low",
  parameters: { type: "object", properties: {} },
};

export const completeTodoManifest: ToolManifest = {
  name: "complete_todo",
  displayName: "Complete To-do",
  description: "Mark one of the user's to-dos as done, by the id from list_todos. Use when the user says they've done it or asks you to clear it.",
  category: "system",
  riskLevel: "low",
  parameters: {
    type: "object",
    properties: {
      id: { type: "string", description: "The to-do's id from list_todos." },
    },
    required: ["id"],
  },
};

export function createAddTodoTool(context: ToolContext): AgentTool {
  return {
    name: addTodoManifest.name,
    description: addTodoManifest.description,
    parameters: addTodoManifest.parameters,
    async execute(args) {
      const title = normalizeTodoTitle(args.title);
      if (!title) return JSON.stringify({ success: false, error: `title is required and must be under ${MAX_TODO_TITLE} characters` });
      const dueOn = args.due_on === undefined || args.due_on === null || args.due_on === "" ? null : normalizeDueOn(args.due_on);
      if (args.due_on && !dueOn) return JSON.stringify({ success: false, error: "due_on must be a date like 2026-12-31" });

      const { data, error } = await context.supabase
        .from("todos")
        .insert({ user_id: context.userId, project_id: context.projectId ?? null, title, due_on: dueOn, source: context.source })
        .select("id")
        .single();
      if (error) return JSON.stringify({ success: false, error: missingTable(error) ? NOT_SET_UP : error.message });
      return JSON.stringify({ success: true, id: data.id, title, due_on: dueOn });
    },
  };
}

export function createListTodosTool(context: ToolContext): AgentTool {
  return {
    name: listTodosManifest.name,
    description: listTodosManifest.description,
    parameters: listTodosManifest.parameters,
    async execute() {
      const todos = await listOpenTodos(context.supabase, context.userId, 50);
      return JSON.stringify({ success: true, todos: todos.map((todo) => ({ id: todo.id, title: todo.title, due_on: todo.dueOn })) });
    },
  };
}

export function createCompleteTodoTool(context: ToolContext): AgentTool {
  return {
    name: completeTodoManifest.name,
    description: completeTodoManifest.description,
    parameters: completeTodoManifest.parameters,
    async execute(args) {
      const id = String(args.id || "").trim();
      if (!/^[0-9a-f-]{36}$/i.test(id)) return JSON.stringify({ success: false, error: "id must be a to-do id from list_todos" });
      const { data, error } = await context.supabase
        .from("todos")
        .update({ completed_at: new Date().toISOString() })
        .eq("id", id)
        .eq("user_id", context.userId)
        .is("completed_at", null)
        .select("title");
      if (error) return JSON.stringify({ success: false, error: missingTable(error) ? NOT_SET_UP : error.message });
      if (!data?.length) return JSON.stringify({ success: false, error: "No open to-do with that id" });
      return JSON.stringify({ success: true, title: (data[0] as { title: string }).title });
    },
  };
}
