"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, CircleCheck, FileText, FolderKanban, MessageSquare, Plus, Settings, Workflow } from "lucide-react";
import { CommandPalette, type CommandItem } from "@/components/chat/command-palette";
import { OPEN_COMMAND_EVENT, SpaceGlyph } from "@/components/app/app-sidebar";
import type { Space } from "@/components/chat/space-switcher";
import type { AppLocale } from "@/lib/i18n";

const COPY: Record<AppLocale, { placeholder: string; goTo: string; spaces: string; general: string; newSpace: string; pages: string[] }> = {
  en: { placeholder: "Search pages and spaces…", goTo: "Go to", spaces: "Spaces", general: "General", newSpace: "New space", pages: ["Chat", "Spaces", "Docs", "Workflows", "Activity", "Approvals", "Settings"] },
  ko: { placeholder: "페이지와 스페이스 검색…", goTo: "이동", spaces: "스페이스", general: "일반", newSpace: "새 스페이스", pages: ["채팅", "스페이스", "문서", "워크플로우", "활동", "승인", "설정"] },
  ja: { placeholder: "ページとスペースを検索…", goTo: "移動", spaces: "スペース", general: "一般", newSpace: "新しいスペース", pages: ["チャット", "スペース", "文書", "ワークフロー", "アクティビティ", "承認", "設定"] },
  zh: { placeholder: "搜索页面和空间…", goTo: "前往", spaces: "空间", general: "通用", newSpace: "新建空间", pages: ["聊天", "空间", "文档", "工作流", "活动", "审批", "设置"] },
};

const PAGES = [
  { path: "/chat", icon: MessageSquare },
  { path: "/projects", icon: FolderKanban },
  { path: "/docs", icon: FileText },
  { path: "/workflows", icon: Workflow },
  { path: "/activity", icon: Activity },
  { path: "/approvals", icon: CircleCheck },
  { path: "/settings", icon: Settings },
];

/**
 * The ⌘K palette on every app page except chat, which mounts its own richer
 * one. Opens on ⌘K / Ctrl+K or the sidebar's search button.
 */
export function AppCommand({ locale }: { locale: AppLocale }) {
  const router = useRouter();
  const copy = COPY[locale];
  const [open, setOpen] = useState(false);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const requested = useRef(false);

  useEffect(() => {
    // Spaces load the first time the palette opens, not on every page view.
    const loadSpaces = () => {
      if (requested.current) return;
      requested.current = true;
      void fetch("/api/projects").then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (Array.isArray(data?.projects)) setSpaces(data.projects); })
        .catch(() => {});
    };
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        loadSpaces();
        setOpen((value) => !value);
      }
    };
    const onOpen = () => { loadSpaces(); setOpen(true); };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_COMMAND_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_COMMAND_EVENT, onOpen);
    };
  }, []);

  const items = useMemo<CommandItem[]>(() => [
    ...PAGES.map(({ path, icon: Icon }, i) => ({
      id: `page-${path}`,
      label: copy.pages[i],
      group: copy.goTo,
      glyph: <Icon className="h-4 w-4" />,
      onSelect: () => router.push(path),
    })),
    {
      id: "space-general",
      label: copy.general,
      group: copy.spaces,
      keywords: "space",
      glyph: <SpaceGlyph space={null} />,
      onSelect: () => router.push("/chat"),
    },
    ...spaces.map((space) => ({
      id: `space-${space.id}`,
      label: space.name,
      group: copy.spaces,
      keywords: "space",
      glyph: <SpaceGlyph space={space} />,
      onSelect: () => router.push(`/chat?project=${encodeURIComponent(space.id)}`),
    })),
    {
      id: "space-new",
      label: copy.newSpace,
      group: copy.spaces,
      keywords: "create add space",
      glyph: <Plus className="h-4 w-4" />,
      onSelect: () => router.push("/projects?new=1"),
    },
  ], [copy, router, spaces]);

  if (!open) return null;
  return <CommandPalette onClose={() => setOpen(false)} placeholder={copy.placeholder} items={items} />;
}
