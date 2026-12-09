import type { MessageSource } from "@/lib/types/database";

export type PermissionDecision = "allow" | "deny" | "confirm";

export interface PermissionPolicy {
  riskDefaults: Record<"low" | "medium" | "high", PermissionDecision>;
  toolOverrides?: Record<string, PermissionDecision>;
  maxCallsPerTool?: Record<string, number>;
  /**
   * Once a tool that returns untrusted external content (web pages, email,
   * Drive files) has run in this turn, these otherwise auto-allowed tools are
   * escalated to `confirm`. This is the prompt-injection tripwire: an
   * instruction planted in fetched content can't silently schedule tasks or
   * put events on the user's calendar without the user seeing it first.
   */
  escalateAfterUntrusted?: readonly string[];
}

/**
 * Tools whose output is fetched from outside the user's own data and may
 * therefore carry injected instructions. Their results are wrapped in an
 * untrusted-content envelope and flip the escalation tripwire above.
 */
export const UNTRUSTED_OUTPUT_TOOLS: ReadonlySet<string> = new Set([
  "web_fetch",
  "web_search",
  "gmail_search",
  "gmail_read",
  "drive_search",
  "drive_read",
  "mcp_call",
]);

export const DEFAULT_POLICY: PermissionPolicy = {
  riskDefaults: {
    low: "allow",
    medium: "allow",
    high: "confirm",
  },
  toolOverrides: {
    // Writes into the user's mailbox on their behalf — always show it first.
    gmail_draft: "confirm",
  },
  maxCallsPerTool: {
    delegate_task: 3,
  },
  // add_todo too: a to-do planted by an email would sit in the sidebar and the morning post.
  escalateAfterUntrusted: ["schedule_task", "create_calendar_event", "update_calendar_event", "add_todo"],
};

/**
 * Every source can now ask for approval: a pending action is stored on the
 * assistant message and listed on the Approvals page (/approvals), so Telegram
 * and scheduled runs queue it instead of being denied. Kept as the single entry
 * point so a source can be special-cased again without touching callers.
 */
export function policyForSource(_source: MessageSource, base: PermissionPolicy = DEFAULT_POLICY): PermissionPolicy {
  return base;
}

export function checkPermission(
  policy: PermissionPolicy,
  toolName: string,
  riskLevel: "low" | "medium" | "high",
  callCountThisRun: number,
  context: { untrustedContentSeen?: boolean } = {},
): PermissionDecision {
  // Tool override takes highest priority. A user's "allow" still goes back to
  // asking once untrusted content has been read this turn (see below).
  const override = policy.toolOverrides?.[toolName];
  if (override && override !== "allow") {
    return override;
  }

  // Rate limit check
  const maxCalls = policy.maxCallsPerTool?.[toolName];
  if (maxCalls !== undefined && callCountThisRun >= maxCalls) {
    return "deny";
  }

  const decision = override ?? policy.riskDefaults[riskLevel];
  if (
    decision === "allow" &&
    context.untrustedContentSeen &&
    (policy.escalateAfterUntrusted?.includes(toolName) || (override === "allow" && riskLevel !== "low"))
  ) {
    return "confirm";
  }
  return decision;
}
