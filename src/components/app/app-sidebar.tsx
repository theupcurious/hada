"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, CircleCheck, FileText, FolderKanban, MessageSquare, Plus, Search, Settings, Workflow, type LucideIcon } from "lucide-react";
import { APPROVALS_CHANGED_EVENT } from "@/lib/approvals";
import type { ActiveRun } from "@/lib/active-runs";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { Space } from "@/components/chat/space-switcher";
import type { AppLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const COPY: Record<AppLocale, { nav: string[]; spaces: string; general: string; newSpace: string; settings: string; usage: string; navLabel: string; search: string; running: string }> = {
  en: { nav: ["Chat", "Spaces", "Docs", "Workflows", "Activity", "Approvals"], spaces: "Spaces", general: "General", newSpace: "New space", settings: "Settings", usage: "Usage", navLabel: "Main navigation", search: "Search or jump to…", running: "Running" },
  ko: { nav: ["채팅", "스페이스", "문서", "워크플로우", "활동", "승인"], spaces: "스페이스", general: "일반", newSpace: "새 스페이스", settings: "설정", usage: "사용량", navLabel: "주 메뉴", search: "검색 또는 이동…", running: "진행 중" },
  ja: { nav: ["チャット", "スペース", "文書", "ワークフロー", "アクティビティ", "承認"], spaces: "スペース", general: "一般", newSpace: "新しいスペース", settings: "設定", usage: "使用量", navLabel: "メインナビゲーション", search: "検索・移動…", running: "実行中" },
  zh: { nav: ["聊天", "空间", "文档", "工作流", "活动", "审批"], spaces: "空间", general: "通用", newSpace: "新建空间", settings: "设置", usage: "用量", navLabel: "主导航", search: "搜索或跳转…", running: "进行中" },
};

/** Window event that opens the ⌘K palette (the chat page's, or the app-wide one elsewhere). */
export const OPEN_COMMAND_EVENT = "hada:open-command";

const NAV: Array<{ path: string; icon: LucideIcon }> = [
  { path: "/chat", icon: MessageSquare },
  { path: "/projects", icon: FolderKanban },
  { path: "/docs", icon: FileText },
  { path: "/workflows", icon: Workflow },
  { path: "/activity", icon: Activity },
  { path: "/approvals", icon: CircleCheck },
];

/** Stable hue from a space id, so an uncoloured space keeps the same dot everywhere. */
function spaceHue(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(hash) % 360;
}

/** A space's emoji if set, else its accent colour (or hashed hue) dot. */
export function SpaceGlyph({ space }: { space: Space | null }) {
  if (space?.emoji?.trim()) {
    return <span className="w-4 shrink-0 text-center text-sm leading-none" aria-hidden>{space.emoji}</span>;
  }
  const background = space ? space.color || `hsl(${spaceHue(space.id)} 62% 50%)` : undefined;
  return (
    <span className="flex w-4 shrink-0 justify-center" aria-hidden>
      <span className={cn("h-2 w-2 rounded-full", !space && "bg-zinc-400 dark:bg-zinc-500")} style={background ? { backgroundColor: background } : undefined} />
    </span>
  );
}

interface UsageSummary {
  label: string;
  fraction: number | null;
  /** "612 / 1,500", or null for exempt accounts. */
  count: string | null;
}

export interface AppSidebarProps {
  locale: AppLocale;
  pathname: string;
  /** Workflows also highlights for the legacy settings tab. */
  isWorkflowsTab: boolean;
  activeSpaceId: string | null;
  /** When given, the chat page's own list (kept in sync with its switcher); otherwise fetched. */
  spaces?: readonly Space[];
  /** When given, selecting a space calls this instead of navigating (the chat page switches in place). */
  onSelectSpace?: (space: Space | null) => void;
  /** Called after any navigation, so the mobile drawer can close. */
  onNavigate?: () => void;
  className?: string;
}

export function AppSidebar({ locale, pathname, isWorkflowsTab, activeSpaceId, spaces: providedSpaces, onSelectSpace, onNavigate, className }: AppSidebarProps) {
  const copy = COPY[locale];
  const [fetchedSpaces, setFetchedSpaces] = useState<Space[] | null>(null);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const [running, setRunning] = useState<ActiveRun[]>([]);
  const spaces = providedSpaces ?? fetchedSpaces ?? [];

  useEffect(() => {
    if (providedSpaces) return;
    let cancelled = false;
    void fetch("/api/projects").then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (!cancelled && Array.isArray(data?.projects)) setFetchedSpaces(data.projects); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [providedSpaces]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/usage").then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.limits?.label) return;
        const used = typeof data.usage?.runs === "number" ? data.usage.runs : null;
        const limit = data.limits.monthlyMessages;
        const metered = !data.exempt && used !== null && Boolean(limit);
        setUsage({
          label: data.limits.label,
          fraction: metered ? Math.min(1, used / limit) : null,
          count: metered ? `${used.toLocaleString()} / ${Number(limit).toLocaleString()}` : null,
        });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void fetch("/api/approvals", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (!cancelled && Array.isArray(data?.approvals)) setPendingApprovals(data.approvals.length); })
        .catch(() => {});
    };
    load();
    window.addEventListener(APPROVALS_CHANGED_EVENT, load);
    return () => { cancelled = true; window.removeEventListener(APPROVALS_CHANGED_EVENT, load); };
  }, []);

  // Running tasks: checked on load and when the window regains focus, then
  // every 10 s only while something is running.
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const load = () => {
      window.clearTimeout(timer);
      void fetch("/api/runs/active", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (cancelled || !Array.isArray(data?.active)) return;
          setRunning(data.active);
          if (data.active.length) timer = window.setTimeout(load, 10_000);
        })
        .catch(() => {});
    };
    load();
    window.addEventListener("focus", load);
    return () => { cancelled = true; window.clearTimeout(timer); window.removeEventListener("focus", load); };
  }, []);

  const withSpace = (path: string) => (activeSpaceId ? `${path}?project=${encodeURIComponent(activeSpaceId)}` : path);
  const isActive = (path: string) => pathname === path || (path === "/workflows" && isWorkflowsTab);
  const row = (active: boolean) =>
    cn(
      "flex min-h-9 w-full items-center gap-3 rounded-md px-2.5 text-left text-sm transition-colors",
      active
        ? "bg-white font-semibold text-zinc-950 shadow-[0_0_0_1px] shadow-zinc-200 dark:bg-zinc-900 dark:text-zinc-50 dark:shadow-zinc-800"
        : "text-zinc-600 hover:bg-zinc-900/[0.04] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100",
    );

  const spaceRow = (space: Space | null) => {
    const active = (space?.id ?? null) === activeSpaceId;
    const label = space?.name ?? copy.general;
    const className = cn(row(active), active && "font-semibold");
    const content = <><SpaceGlyph space={space} /><span className="min-w-0 flex-1 truncate">{label}</span></>;
    if (onSelectSpace) {
      return (
        <button key={space?.id ?? "general"} type="button" aria-current={active ? "page" : undefined} className={className}
          onClick={() => { onSelectSpace(space); onNavigate?.(); }}>
          {content}
        </button>
      );
    }
    return (
      <Link key={space?.id ?? "general"} href={space ? `/chat?project=${encodeURIComponent(space.id)}` : "/chat"} aria-current={active ? "page" : undefined}
        className={className} onClick={onNavigate}>
        {content}
      </Link>
    );
  };

  return (
    <div className={cn("flex h-full flex-col gap-6 overflow-y-auto px-3 py-4", className)}>
      <Link href={withSpace("/chat")} onClick={onNavigate} className="flex items-baseline gap-1.5 px-2.5">
        <span className="font-display text-[1.375rem] font-semibold">Hada</span>
        <span aria-hidden className="text-xs text-zinc-500 dark:text-zinc-400">하다</span>
      </Link>

      <button type="button" onClick={() => { window.dispatchEvent(new Event(OPEN_COMMAND_EVENT)); onNavigate?.(); }}
        className="-mt-2 flex h-9 items-center gap-2 rounded-md border border-zinc-200 bg-white px-2.5 text-left text-[13px] text-zinc-500 transition-colors hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-200">
        <Search className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="flex-1 truncate">{copy.search}</span>
        <kbd className="rounded border border-zinc-200 px-1.5 font-sans text-[11px] text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">⌘K</kbd>
      </button>

      <nav aria-label={copy.navLabel} className="flex flex-col gap-0.5">
        {NAV.map(({ path, icon: Icon }, i) => {
          const active = isActive(path);
          return (
            <Link key={path} href={withSpace(path)} aria-current={active ? "page" : undefined} onClick={onNavigate} className={row(active)}>
              <Icon className={cn("h-4 w-4 shrink-0", active ? "text-brand-600 dark:text-brand-400" : "")} aria-hidden />
              <span className="flex-1">{copy.nav[i]}</span>
              {path === "/approvals" && pendingApprovals > 0 && (
                <span className="rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold tabular-nums leading-5 text-white" aria-label={`${pendingApprovals} waiting`}>{pendingApprovals}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {running.length > 0 && (
        <section aria-label={copy.running} className="flex flex-col gap-0.5">
          <span className="px-2.5 pb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">{copy.running}</span>
          {running.map((run) => (
            <Link key={run.id} href={run.href} onClick={onNavigate} title={run.label}
              className="flex min-h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] text-zinc-700 hover:bg-zinc-900/[0.04] dark:text-zinc-300 dark:hover:bg-white/[0.04]">
              <span className="flex w-4 shrink-0 justify-center" aria-hidden><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" /></span>
              <span className="min-w-0 flex-1 truncate">{run.label}</span>
            </Link>
          ))}
        </section>
      )}

      <section aria-label={copy.spaces} className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between px-2.5 pb-1">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{copy.spaces}</span>
          <Link href="/projects?new=1" onClick={onNavigate} aria-label={copy.newSpace}
            className="-mr-1 flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-900/[0.05] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100">
            <Plus className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        {spaceRow(null)}
        {spaces.map((space) => spaceRow(space))}
      </section>

      <div className="mt-auto flex flex-col gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        {usage && (
          <Link href="/settings?tab=billing" onClick={onNavigate} className="flex flex-col gap-2 rounded-md px-2.5 py-1 hover:bg-zinc-900/[0.04] dark:hover:bg-white/[0.04]">
            <span className="flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>{usage.label}</span><span className="tabular-nums">{usage.count ?? copy.usage}</span>
            </span>
            {usage.fraction !== null && (
              <span className="h-1 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden>
                <span className="block h-full rounded-full bg-zinc-700 dark:bg-zinc-300" style={{ width: `${Math.round(usage.fraction * 100)}%` }} />
              </span>
            )}
          </Link>
        )}
        <div className="flex items-center justify-between">
          <Link href="/settings" onClick={onNavigate} aria-current={pathname === "/settings" && !isWorkflowsTab ? "page" : undefined}
            className={cn(row(pathname === "/settings" && !isWorkflowsTab), "w-auto flex-1")}>
            <Settings className="h-4 w-4 shrink-0" aria-hidden />{copy.settings}
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}
