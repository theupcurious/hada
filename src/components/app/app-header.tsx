"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { AppSidebar, SpaceGlyph } from "@/components/app/app-sidebar";
import { AppCommand } from "@/components/app/app-command";
import type { Space } from "@/components/chat/space-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useResolvedLocale } from "@/lib/hooks/use-resolved-locale";

interface HeaderProps {
  children?: ReactNode;
  /** Mobile-only space control (the chat page's switcher); the sidebar lists spaces on desktop. */
  spaceControl?: ReactNode;
  space?: { id: string; name: string; emoji?: string | null; color?: string | null } | null;
  /** The chat page passes its list and in-place switcher so the sidebar stays in sync. */
  spaces?: readonly Space[];
  onSelectSpace?: (space: Space | null) => void;
}

const labels = {
  en: { general: "General", openNav: "Open navigation", closeNav: "Close navigation", space: "Space" },
  ko: { general: "일반", openNav: "메뉴 열기", closeNav: "메뉴 닫기", space: "스페이스" },
  ja: { general: "一般", openNav: "メニューを開く", closeNav: "メニューを閉じる", space: "スペース" },
  zh: { general: "通用", openNav: "打开导航", closeNav: "关闭导航", space: "空间" },
};

/**
 * App chrome: a persistent left sidebar on desktop (fixed; `body:has([data-app-sidebar])`
 * in globals.css reserves its width) and a slim top bar holding page actions. On small
 * screens the sidebar becomes a slide-out drawer behind the menu button.
 */
export function AppHeader(props: HeaderProps) {
  return <Suspense fallback={<div className="h-14 border-b border-border" />}><HeaderContent {...props} /></Suspense>;
}

function HeaderContent({ children, space, spaceControl, spaces, onSelectSpace }: HeaderProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const locale = useResolvedLocale();
  const copy = labels[locale];
  // The chat page seeds its space from the URL only in the browser, so fall back to
  // the URL (which the server sees too) until it has one — keeps hydration in sync.
  const projectId = space?.id ?? params.get("project");
  const [resolved, setResolved] = useState<{ id: string; name: string; emoji?: string | null; color?: string | null } | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!projectId || space !== undefined) return;
    let cancelled = false;
    void fetch(`/api/projects/${encodeURIComponent(projectId)}`).then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (!cancelled) setResolved(data?.project ?? null); }).catch(() => {});
    return () => { cancelled = true; };
  }, [projectId, space]);

  useEffect(() => {
    if (!drawerOpen) return;
    closeButton.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setDrawerOpen(false); toggle.current?.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [drawerOpen]);

  // A space without a name yet is the chat page's URL seed; render it like the server did.
  const candidate = space ?? (resolved?.id === projectId ? resolved : null);
  const activeSpace = candidate?.name ? candidate : null;
  const spaceName = activeSpace?.name || (projectId ? copy.space : copy.general);
  const isWorkflowsTab = pathname === "/settings" && params.get("tab") === "tasks";
  const sidebarProps = { locale, pathname, isWorkflowsTab, activeSpaceId: projectId, spaces, onSelectSpace };
  const spaceChip = (
    <Link href={projectId ? `/chat?project=${encodeURIComponent(projectId)}` : "/chat"} aria-label={`Active space: ${spaceName}`}
      className="flex max-w-44 items-center gap-2 truncate rounded-md px-2 py-1 text-sm text-zinc-600 hover:bg-zinc-900/[0.04] dark:text-zinc-300 dark:hover:bg-white/[0.05]">
      <SpaceGlyph space={activeSpace ? { id: activeSpace.id, name: activeSpace.name, emoji: activeSpace.emoji, color: activeSpace.color } : null} />
      <span className="truncate">{spaceName}</span>
    </Link>
  );

  return (
    <>
      {pathname !== "/chat" && <AppCommand locale={locale} />}
      <aside data-app-sidebar className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 md:block">
        <AppSidebar {...sidebarProps} />
      </aside>

      <header className="sticky top-0 z-30 shrink-0 border-b border-zinc-200 bg-zinc-50/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="flex min-h-14 items-center justify-between gap-2 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-1.5">
            <button ref={toggle} type="button" aria-label={copy.openNav} aria-expanded={drawerOpen} aria-controls="app-nav-drawer"
              onClick={() => setDrawerOpen(true)}
              className="-ml-1 flex h-10 w-10 items-center justify-center rounded-md text-zinc-700 hover:bg-zinc-900/[0.05] dark:text-zinc-300 dark:hover:bg-white/[0.06] md:hidden">
              <Menu className="h-5 w-5" aria-hidden />
            </button>
            <span className="md:hidden">{spaceControl ?? spaceChip}</span>
            <span className="hidden md:block">{spaceChip}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">{children ?? <span className="md:hidden"><ThemeToggle /></span>}</div>
        </div>
      </header>

      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-zinc-950/40" onClick={() => setDrawerOpen(false)} aria-hidden />
            <motion.aside id="app-nav-drawer" role="dialog" aria-modal="true" aria-label={copy.openNav}
              initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-zinc-200 bg-zinc-50 shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
              <button ref={closeButton} type="button" aria-label={copy.closeNav} onClick={() => { setDrawerOpen(false); toggle.current?.focus(); }}
                className="absolute right-2 top-3 flex h-10 w-10 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-900/[0.05] dark:text-zinc-300">
                <X className="h-5 w-5" aria-hidden />
              </button>
              <AppSidebar {...sidebarProps} onNavigate={() => setDrawerOpen(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
