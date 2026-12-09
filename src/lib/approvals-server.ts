import type { SupabaseClient } from "@supabase/supabase-js";
import type { MessageMetadata } from "@/lib/types/database";
import type { PendingApproval } from "@/lib/approvals";

/** Actions waiting for approval in any of the user's conversations, newest first. */
export async function listPendingApprovals(supabase: SupabaseClient, userId: string): Promise<PendingApproval[]> {
  const { data: conversations, error: conversationError } = await supabase
    .from("conversations")
    .select("id, project_id")
    .eq("user_id", userId);
  if (conversationError) throw new Error(conversationError.message);

  const rows = (conversations ?? []) as Array<{ id: string; project_id: string | null }>;
  if (rows.length === 0) return [];

  const { data: messages, error: messageError } = await supabase
    .from("messages")
    .select("id, conversation_id, content, metadata, created_at")
    .in("conversation_id", rows.map((row) => row.id))
    .eq("role", "assistant")
    .eq("metadata->confirmation->>pending", "true")
    .order("created_at", { ascending: false })
    .limit(50);
  if (messageError) throw new Error(messageError.message);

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

  return approvals;
}
