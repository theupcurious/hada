import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import type { MessageMetadata } from "@/lib/types/database";
import type { PendingApproval } from "@/lib/approvals";

export const dynamic = "force-dynamic";

/**
 * Actions waiting for approval across every conversation (General and each
 * Space). They are resolved through POST /api/chat/confirm-action.
 */
export async function GET() {
  const supabase = await createClient();
  const { user, error: authError } = await getAuthenticatedUser(supabase);
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: conversations, error: conversationError } = await supabase
    .from("conversations")
    .select("id, project_id")
    .eq("user_id", user.id);
  if (conversationError) return NextResponse.json({ error: conversationError.message }, { status: 500 });

  const rows = (conversations ?? []) as Array<{ id: string; project_id: string | null }>;
  if (rows.length === 0) return NextResponse.json({ approvals: [] });

  const { data: messages, error: messageError } = await supabase
    .from("messages")
    .select("id, conversation_id, content, metadata, created_at")
    .in("conversation_id", rows.map((row) => row.id))
    .eq("role", "assistant")
    .eq("metadata->confirmation->>pending", "true")
    .order("created_at", { ascending: false })
    .limit(50);
  if (messageError) return NextResponse.json({ error: messageError.message }, { status: 500 });

  const projectIds = [...new Set(rows.map((row) => row.project_id).filter((id): id is string => Boolean(id)))];
  const projectNames = new Map<string, string>();
  if (projectIds.length) {
    const { data: projects } = await supabase.from("projects").select("id, name").in("id", projectIds);
    for (const project of (projects ?? []) as Array<{ id: string; name: string }>) projectNames.set(project.id, project.name);
  }
  const projectByConversation = new Map(rows.map((row) => [row.id, row.project_id]));

  const approvals: PendingApproval[] = [];
  for (const message of (messages ?? []) as Array<{ id: string; conversation_id: string; content: string; metadata: MessageMetadata | null; created_at: string }>) {
    const confirmation = message.metadata?.confirmation;
    const toolName = confirmation?.function?.name;
    if (!confirmation?.pending || !toolName) continue;
    const projectId = projectByConversation.get(message.conversation_id) ?? null;
    approvals.push({
      messageId: message.id,
      toolName,
      args: (confirmation.function?.arguments ?? {}) as Record<string, unknown>,
      createdAt: message.created_at,
      source: typeof message.metadata?.source === "string" ? message.metadata.source : "web",
      space: projectId ? { id: projectId, name: projectNames.get(projectId) ?? "Space" } : null,
      note: message.content.replace(/\s+/g, " ").trim().slice(0, 200),
    });
  }

  return NextResponse.json({ approvals });
}
