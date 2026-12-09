"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { CONFIGURABLE_TOOLS, normalizeToolRules, type ConfigurableTool, type ToolRule } from "@/lib/chat/tool-rules";
import { cn } from "@/lib/utils";

const RULES: Array<{ value: ToolRule; label: string }> = [
  { value: "ask", label: "Ask first" },
  { value: "allow", label: "Allow" },
  { value: "off", label: "Off" },
];

/** Settings → Permissions: per-tool Ask first / Allow / Off, saved to users.settings.tool_rules. */
export function PermissionsTab() {
  const supabase = useMemo(() => createClient(), []);
  const [rules, setRules] = useState<Record<string, ToolRule> | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void supabase.from("users").select("settings").single().then(({ data, error: loadError }) => {
      if (cancelled) return;
      if (loadError) { setError("Permissions couldn’t be loaded. Refresh to try again."); setRules({}); return; }
      setRules(normalizeToolRules((data?.settings as { tool_rules?: unknown } | null)?.tool_rules));
    });
    return () => { cancelled = true; };
  }, [supabase]);

  const groups = useMemo(() => {
    const byGroup = new Map<string, ConfigurableTool[]>();
    for (const tool of CONFIGURABLE_TOOLS) byGroup.set(tool.group, [...(byGroup.get(tool.group) ?? []), tool]);
    return [...byGroup.entries()];
  }, []);

  const save = async (tool: ConfigurableTool, rule: ToolRule) => {
    if (!rules) return;
    setSaving(tool.name);
    setError(null);
    const next = { ...rules };
    if (rule === tool.defaultRule) delete next[tool.name]; else next[tool.name] = rule;
    // Re-read settings so this write never drops a change made elsewhere.
    const { data: current, error: readError } = await supabase.from("users").select("id, settings").single();
    if (readError || !current) { setError("Couldn’t save. Try again."); setSaving(null); return; }
    const settings = { ...((current.settings as Record<string, unknown> | null) ?? {}), tool_rules: next };
    const { error: writeError } = await supabase.from("users").update({ settings }).eq("id", current.id);
    if (writeError) setError("Couldn’t save. Try again.");
    else setRules(next);
    setSaving(null);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">Permissions</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Choose what Hada may do on its own. “Ask first” puts the action on your{" "}
          <Link href="/approvals" className="text-brand-700 underline-offset-2 hover:underline dark:text-brand-300">Approvals</Link>{" "}
          page, including ones from Telegram and workflows. Even when allowed, an action goes back to asking if Hada has just read
          an email or web page, so text planted there can’t make it act on its own.
        </p>
      </div>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {groups.map(([group, tools]) => (
        <section key={group} aria-labelledby={`perm-${group}`} className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <h3 id={`perm-${group}`} className="border-b border-zinc-100 bg-zinc-50 px-4 py-2 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">{group}</h3>
          <ul>
            {tools.map((tool) => {
              const current = rules?.[tool.name] ?? tool.defaultRule;
              return (
                <li key={tool.name} className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3 last:border-b-0 dark:border-zinc-800/70">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{tool.label}</p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">{tool.description}</p>
                  </div>
                  <div role="radiogroup" aria-label={tool.label} className="flex rounded-md border border-zinc-200 p-0.5 dark:border-zinc-700">
                    {RULES.map((rule) => (
                      <button key={rule.value} type="button" role="radio" aria-checked={current === rule.value}
                        disabled={!rules || saving === tool.name}
                        onClick={() => { if (current !== rule.value) void save(tool, rule.value); }}
                        className={cn(
                          "h-7 rounded px-2.5 text-xs transition-colors disabled:opacity-60",
                          current === rule.value
                            ? "bg-zinc-900 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                            : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100",
                        )}>
                        {rule.label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
