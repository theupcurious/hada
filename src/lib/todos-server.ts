import type { SupabaseClient } from "@supabase/supabase-js";
import { sortTodos, type TodoItem } from "@/lib/todos";
import type { Todo } from "@/lib/types/database";

export function toTodoItem(row: Pick<Todo, "id" | "title" | "due_on" | "project_id" | "completed_at" | "created_at">): TodoItem {
  return { id: row.id, title: row.title, dueOn: row.due_on, projectId: row.project_id, completedAt: row.completed_at, createdAt: row.created_at };
}

/**
 * The user's open to-dos, due-dated first. Scoped to `userId`, so safe with the
 * admin client. Returns [] on any error, including the table not existing yet
 * (migration 028 not applied).
 */
export async function listOpenTodos(supabase: SupabaseClient, userId: string, limit = 20): Promise<TodoItem[]> {
  const { data, error } = await supabase
    .from("todos")
    .select("id, title, due_on, project_id, completed_at, created_at")
    .eq("user_id", userId)
    .is("completed_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error || !data) return [];
  return sortTodos((data as Todo[]).map(toTodoItem)).slice(0, limit);
}
