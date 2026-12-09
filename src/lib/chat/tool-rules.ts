import type { PermissionDecision, PermissionPolicy } from "@/lib/chat/tool-permissions";

/**
 * Per-tool rules a user sets in Settings → Permissions, stored in
 * `users.settings.tool_rules`. "ask" queues the action for approval, "allow"
 * runs it, "off" never runs it. Tools without a rule keep the default policy.
 */
export type ToolRule = "ask" | "allow" | "off";

export interface ConfigurableTool {
  name: string;
  label: string;
  description: string;
  group: "Email" | "Calendar" | "Docs" | "Web" | "Workflows";
  /** What the default policy does when no rule is set. */
  defaultRule: ToolRule;
}

/** Tools worth a user-facing rule: anything that acts, plus the web tools people may want off. */
export const CONFIGURABLE_TOOLS: readonly ConfigurableTool[] = [
  { name: "gmail_send", label: "Send email", description: "Sends an email from your Gmail account.", group: "Email", defaultRule: "ask" },
  { name: "gmail_draft", label: "Draft email", description: "Saves a draft in your Gmail.", group: "Email", defaultRule: "ask" },
  { name: "create_calendar_event", label: "Create events", description: "Adds events to your calendar, which can invite guests.", group: "Calendar", defaultRule: "allow" },
  { name: "update_calendar_event", label: "Change events", description: "Moves or edits existing events.", group: "Calendar", defaultRule: "allow" },
  { name: "delete_calendar_event", label: "Delete events", description: "Removes events from your calendar.", group: "Calendar", defaultRule: "ask" },
  { name: "create_document", label: "Create docs", description: "Writes new docs in Hada.", group: "Docs", defaultRule: "allow" },
  { name: "update_document", label: "Edit docs", description: "Changes docs in Hada.", group: "Docs", defaultRule: "allow" },
  { name: "delete_document", label: "Delete docs", description: "Deletes docs in Hada.", group: "Docs", defaultRule: "ask" },
  { name: "web_search", label: "Search the web", description: "Looks things up with a search engine.", group: "Web", defaultRule: "allow" },
  { name: "web_fetch", label: "Read web pages", description: "Opens and reads pages it found.", group: "Web", defaultRule: "allow" },
  { name: "schedule_task", label: "Schedule tasks", description: "Sets up reminders and recurring runs.", group: "Workflows", defaultRule: "allow" },
];

const CONFIGURABLE_NAMES = new Set(CONFIGURABLE_TOOLS.map((tool) => tool.name));

const DECISION: Record<ToolRule, PermissionDecision> = { ask: "confirm", allow: "allow", off: "deny" };

/** Keeps only known tools and valid rules from untrusted settings JSON. */
export function normalizeToolRules(value: unknown): Record<string, ToolRule> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const rules: Record<string, ToolRule> = {};
  for (const [name, rule] of Object.entries(value as Record<string, unknown>)) {
    if (CONFIGURABLE_NAMES.has(name) && (rule === "ask" || rule === "allow" || rule === "off")) rules[name] = rule;
  }
  return rules;
}

/** The default policy with the user's rules layered on as tool overrides. */
export function applyToolRules(policy: PermissionPolicy, rules: Record<string, ToolRule>): PermissionPolicy {
  const overrides = { ...(policy.toolOverrides ?? {}) };
  for (const [name, rule] of Object.entries(rules)) overrides[name] = DECISION[rule];
  return { ...policy, toolOverrides: overrides };
}
