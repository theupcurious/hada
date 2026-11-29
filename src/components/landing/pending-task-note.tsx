"use client";

import { useSyncExternalStore } from "react";
import { peekPendingTask } from "@/lib/pending-task";
import type { AppLocale } from "@/lib/i18n";

const COPY: Record<AppLocale, string> = {
  en: "Your task is saved. Hada starts on it as soon as you're in.",
  ko: "작업이 저장되었어요. 로그인하면 Hada가 바로 시작해요.",
  ja: "タスクは保存されています。ログインするとすぐに Hada が始めます。",
  zh: "任务已保存。登录后 Hada 会立即开始。",
};

const subscribe = () => () => {};

/** Shown on the auth pages when a task typed on the landing page is waiting. */
export function PendingTaskNote({ locale }: { locale: AppLocale }) {
  const task = useSyncExternalStore(subscribe, () => peekPendingTask(), () => null);
  if (!task) return null;
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-4 py-3 text-left dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-xs font-medium text-brand-700 dark:text-brand-300">{COPY[locale]}</p>
      <p className="mt-1 line-clamp-3 font-display text-[15px] leading-snug text-zinc-900 dark:text-zinc-100">“{task}”</p>
    </div>
  );
}
