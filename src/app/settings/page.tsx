"use client";

export const dynamic = "force-dynamic";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusTab } from "@/components/settings/status-tab";
import { IntegrationsTab } from "@/components/settings/integrations-tab";
import { AccountTab } from "@/components/settings/account-tab";
import { MemoryTab } from "@/components/settings/memory-tab";
import { TasksTab } from "@/components/settings/tasks-tab";
import { DebugTab } from "@/components/settings/debug-tab";
import { PlanUsageCard } from "@/components/settings/plan-usage-card";
import { PermissionsTab } from "@/components/settings/permissions-tab";
import { HelpTab } from "@/components/settings/help-tab";
import { useResolvedLocale } from "@/lib/hooks/use-resolved-locale";
import type { AppLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ComponentType } from "react";

type SettingsTabId = "integrations" | "account" | "billing" | "permissions" | "memory" | "tasks" | "help" | "status" | "debug";

type SettingsTabDescriptor = {
  id: SettingsTabId;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
};

const SETTINGS_TABS_BY_LOCALE: Record<AppLocale, SettingsTabDescriptor[]> = {
  en: [
    { id: "integrations", label: "Integrations", description: "Google, Telegram, and linked tools", icon: IntegrationsIcon },
    { id: "account", label: "Account", description: "Profile, timezone, and defaults", icon: AccountIcon },
    { id: "billing", label: "Billing & usage", description: "Plan, usage this month, and billing", icon: BillingIcon },
    { id: "permissions", label: "Permissions", description: "What Hada may do on its own", icon: PermissionsIcon },
    { id: "memory", label: "What Hada knows", description: "Your working style, wiki and saved memories", icon: MemoryIcon },
    { id: "tasks", label: "Workflows", description: "Automations Hada runs on a schedule", icon: TasksIcon },
    { id: "help", label: "Help", description: "How docs, wiki ingest, and chat signals work", icon: HelpIcon },
    { id: "status", label: "Status", description: "Runtime health and provider checks", icon: StatusIcon },
  ],
  ko: [
    { id: "integrations", label: "연동", description: "Google, Telegram 및 연결 도구", icon: IntegrationsIcon },
    { id: "account", label: "계정", description: "프로필, 시간대, 기본값", icon: AccountIcon },
    { id: "billing", label: "결제 및 사용량", description: "요금제, 이번 달 사용량, 결제", icon: BillingIcon },
    { id: "permissions", label: "권한", description: "Hada가 스스로 할 수 있는 일", icon: PermissionsIcon },
    { id: "memory", label: "Hada가 아는 것", description: "대화 전반의 저장된 선호도", icon: MemoryIcon },
    { id: "tasks", label: "워크플로우", description: "Hada가 일정에 따라 실행하는 자동화", icon: TasksIcon },
    { id: "help", label: "도움말", description: "문서, 위키 인제스트, 채팅 상태 안내", icon: HelpIcon },
    { id: "status", label: "상태", description: "런타임 상태 및 제공자 점검", icon: StatusIcon },
  ],
  ja: [
    { id: "integrations", label: "連携", description: "Google、Telegram、接続済みツール", icon: IntegrationsIcon },
    { id: "account", label: "アカウント", description: "プロフィール、タイムゾーン、既定値", icon: AccountIcon },
    { id: "billing", label: "請求と使用量", description: "プラン、今月の使用量、請求", icon: BillingIcon },
    { id: "permissions", label: "権限", description: "Hada が自分で実行できること", icon: PermissionsIcon },
    { id: "memory", label: "Hada が知っていること", description: "会話をまたいで保持される設定", icon: MemoryIcon },
    { id: "tasks", label: "ワークフロー", description: "Hada がスケジュール実行する自動化", icon: TasksIcon },
    { id: "help", label: "ヘルプ", description: "Docs、Wiki取り込み、状態表示の説明", icon: HelpIcon },
    { id: "status", label: "ステータス", description: "ランタイム状態とプロバイダー確認", icon: StatusIcon },
  ],
  zh: [
    { id: "integrations", label: "集成", description: "Google、Telegram 和已连接工具", icon: IntegrationsIcon },
    { id: "account", label: "账户", description: "个人资料、时区和默认设置", icon: AccountIcon },
    { id: "billing", label: "账单与用量", description: "套餐、本月用量和账单", icon: BillingIcon },
    { id: "permissions", label: "权限", description: "Hada 可以自行执行的操作", icon: PermissionsIcon },
    { id: "memory", label: "Hada 了解的你", description: "跨会话保存的偏好与事实", icon: MemoryIcon },
    { id: "tasks", label: "工作流", description: "Hada 按计划运行的自动化", icon: TasksIcon },
    { id: "help", label: "帮助", description: "文档、Wiki 导入与状态提示说明", icon: HelpIcon },
    { id: "status", label: "状态", description: "运行状态与提供商检查", icon: StatusIcon },
  ],
};

const SETTINGS_PAGE_COPY: Record<AppLocale, { title: string }> = {
  en: { title: "Settings" },
  ko: { title: "설정" },
  ja: { title: "設定" },
  zh: { title: "设置" },
};

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsContent />
    </Suspense>
  );
}

function SettingsContent() {
  const locale = useResolvedLocale();
  const copy = SETTINGS_PAGE_COPY[locale];
  const searchParams = useSearchParams();
  const router = useRouter();
  const contentRef = useRef<HTMLDivElement>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    fetch("/api/debug/context")
      .then(r => { if (r.ok) setIsAdmin(true); })
      .catch(() => {});
  }, []);

  const baseTabs = SETTINGS_TABS_BY_LOCALE[locale].filter((tab) => tab.id !== "tasks");
  const tabs: SettingsTabDescriptor[] = [
    ...baseTabs,
    ...(isAdmin
      ? [{ id: "debug" as SettingsTabId, label: "Debug", description: "Admin context debug panel", icon: DebugIcon }]
      : []),
  ];

  const initialTab = (() => {
    const tab = searchParams.get("tab");
    return tab && tabs.some((t) => t.id === tab) ? (tab as SettingsTabId) : "integrations";
  })();

  const activeTab = initialTab;
  const setActiveTab = (tab: SettingsTabId) => {
    const query = new URLSearchParams(searchParams.toString());
    query.set("tab", tab);
    router.push(`/settings?${query}`, { scroll: false });
  };
  useEffect(() => {
    contentRef.current?.querySelectorAll<HTMLElement>("[data-settings-scroll]").forEach((node) => { node.scrollTop = 0; });
  }, [activeTab]);
  useEffect(() => {
    if (searchParams.get("tab") !== "tasks") return;
    const query = new URLSearchParams(searchParams.toString());
    query.delete("tab");
    router.replace(`/workflows${query.size ? `?${query}` : ""}`);
  }, [router, searchParams]);

  return (
    <div ref={contentRef} className="h-full">
      <div className="flex h-full flex-col md:hidden">
        <div className="border-b border-border/60 bg-card/80 px-3 py-3 backdrop-blur-sm">
          <div className="-mx-3 overflow-x-auto px-3 pb-1">
            <div className="flex min-w-max gap-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "border-brand-500/60 bg-brand-500/10 text-zinc-950 shadow-sm shadow-brand-500/10 dark:text-zinc-50"
                        : "border-zinc-200/70 bg-white/70 text-zinc-600 dark:border-zinc-800/70 dark:bg-zinc-900/50 dark:text-zinc-300",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div data-settings-scroll className="min-h-0 flex-1 overflow-y-auto px-3 pb-8 pt-3">
          <div className="mx-auto max-w-3xl">
            {/* Page context only. Each tab body renders its own <h2> title and
                subtitle, so repeating the label + description here (as this block
                used to) produced two identical headings stacked on mobile. */}
            <div className="mb-4">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-zinc-400">{copy.title}</p>
            </div>
            {activeTab === "integrations" ? <IntegrationsTab /> : null}
            {activeTab === "account" ? <AccountTab /> : null}
            {activeTab === "billing" ? <PlanUsageCard /> : null}
            {activeTab === "permissions" ? <PermissionsTab /> : null}
            {activeTab === "memory" ? <MemoryTab /> : null}
            {activeTab === "tasks" ? <TasksTab /> : null}
            {activeTab === "help" ? <HelpTab /> : null}
            {activeTab === "status" ? <StatusTab /> : null}
            {activeTab === "debug" ? <DebugTab /> : null}
          </div>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as SettingsTabId)}
        className="hidden h-full w-full flex-col md:flex md:flex-row"
        orientation="vertical"
      >
        <div className="hidden w-60 shrink-0 flex-col gap-4 border-r border-zinc-200 px-4 py-6 dark:border-zinc-800 md:flex">
          <h1 className="px-2.5 font-display text-[1.75rem] font-semibold leading-tight tracking-[-0.01em] text-zinc-950 dark:text-zinc-50">{copy.title}</h1>
          <TabsList aria-label={copy.title} className="flex h-auto flex-col items-stretch gap-0.5 bg-transparent p-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;

              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="h-9 w-full justify-start gap-2.5 rounded-md px-2.5 text-left text-sm font-normal text-zinc-600 shadow-none transition-colors hover:bg-zinc-900/[0.04] hover:text-zinc-950 data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-zinc-950 data-[state=active]:shadow-[0_0_0_1px] data-[state=active]:shadow-zinc-200 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100 dark:data-[state=active]:bg-zinc-900 dark:data-[state=active]:text-zinc-50 dark:data-[state=active]:shadow-zinc-800"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {tab.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <div data-settings-scroll className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-4 sm:px-4 md:px-10 md:py-8">
          <div className="max-w-3xl">
            <TabsContent value="integrations" className="mt-0">
              <IntegrationsTab />
            </TabsContent>
            <TabsContent value="account" className="mt-0">
              <AccountTab />
            </TabsContent>
            <TabsContent value="billing" className="mt-0">
              <PlanUsageCard />
            </TabsContent>
            <TabsContent value="permissions" className="mt-0">
              <PermissionsTab />
            </TabsContent>
            <TabsContent value="memory" className="mt-0">
              <MemoryTab />
            </TabsContent>
            <TabsContent value="tasks" className="mt-0">
              <TasksTab />
            </TabsContent>
            <TabsContent value="help" className="mt-0">
              <HelpTab />
            </TabsContent>
            <TabsContent value="status" className="mt-0">
              <StatusTab />
            </TabsContent>
            <TabsContent value="debug" className="mt-0">
              <DebugTab />
            </TabsContent>
          </div>
        </div>
      </Tabs>
    </div>
  );
}

function DebugIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

function StatusIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  );
}

function IntegrationsIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
    </svg>
  );
}

function AccountIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="8" r="5" />
      <path d="M20 21a8 8 0 0 0-16 0" />
    </svg>
  );
}

function MemoryIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 5c-4.5 0-8 2-8 4.5S7.5 14 12 14s8-2 8-4.5S16.5 5 12 5Z" />
      <path d="M4 9.5V15c0 2.5 3.5 4.5 8 4.5s8-2 8-4.5V9.5" />
      <path d="M8 12.5v3" />
      <path d="M12 13.5V17" />
      <path d="M16 12.5v3" />
    </svg>
  );
}

function TasksIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

function HelpIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
      <path d="M12 17h.01" />
    </svg>
  );
}

function BillingIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </svg>
  );
}

function PermissionsIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
