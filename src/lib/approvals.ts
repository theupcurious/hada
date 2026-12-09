/** Window event fired after an approval is resolved, so counts can refresh. */
export const APPROVALS_CHANGED_EVENT = "hada:approvals-changed";

export interface PendingApproval {
  messageId: string;
  toolName: string;
  args: Record<string, unknown>;
  createdAt: string;
  /** Where it was proposed: web chat, Telegram, or a scheduled workflow. */
  source: string;
  space: { id: string; name: string } | null;
  /** The assistant's message that proposed it, shortened. */
  note: string;
}
