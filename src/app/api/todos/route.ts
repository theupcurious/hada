import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { normalizeDueOn, normalizeTodoTitle } from "@/lib/todos";
import { listOpenTodos, toTodoItem } from "@/lib/todos-server";
import type { Todo } from "@/lib/types/database";

export const dynamic = "force-dynamic";

/** The user's open to-dos. */
export async function GET() {
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const todos = await listOpenTodos(supabase, user.id, 50);
  return NextResponse.json({ todos }, { headers: { "Cache-Control": "no-store" } });
}

/** Add a to-do by hand: { title, dueOn?, projectId? }. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { title?: unknown; dueOn?: unknown; projectId?: unknown } | null;
  const title = normalizeTodoTitle(body?.title);
  if (!title) return NextResponse.json({ error: "Title is required (up to 200 characters)" }, { status: 400 });
  const dueOn = body?.dueOn ? normalizeDueOn(body.dueOn) : null;
  if (body?.dueOn && !dueOn) return NextResponse.json({ error: "dueOn must be YYYY-MM-DD" }, { status: 400 });
  // RLS on projects means a Space id that isn't the user's simply won't match.
  let projectId: string | null = null;
  if (typeof body?.projectId === "string" && body.projectId) {
    const { data: project } = await supabase.from("projects").select("id").eq("id", body.projectId).eq("user_id", user.id).maybeSingle();
    projectId = project?.id ?? null;
  }

  const { data, error } = await supabase
    .from("todos")
    .insert({ user_id: user.id, project_id: projectId, title, due_on: dueOn, source: "sidebar" })
    .select("id, title, due_on, project_id, completed_at, created_at")
    .single();
  if (error || !data) return NextResponse.json({ error: "Couldn't save the to-do" }, { status: 500 });
  return NextResponse.json({ todo: toTodoItem(data as Todo) }, { status: 201 });
}
