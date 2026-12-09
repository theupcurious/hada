import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { toTodoItem } from "@/lib/todos-server";
import type { Todo } from "@/lib/types/database";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Complete or reopen a to-do: { done: boolean }. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { done?: unknown } | null;
  if (typeof body?.done !== "boolean") return NextResponse.json({ error: "done must be true or false" }, { status: 400 });

  const { data, error } = await supabase
    .from("todos")
    .update({ completed_at: body.done ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, title, due_on, project_id, completed_at, created_at")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Couldn't update the to-do" }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ todo: toTodoItem(data as Todo) });
}

/** Delete a to-do. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { error } = await supabase.from("todos").delete().eq("id", id).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Couldn't delete the to-do" }, { status: 500 });
  return new NextResponse(null, { status: 204 });
}
