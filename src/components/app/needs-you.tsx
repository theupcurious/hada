"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, CircleCheck, Plus, X } from "lucide-react";
import type { ActiveRun } from "@/lib/active-runs";
import type { AppLocale } from "@/lib/i18n";
import type { FailedWorkflow, NeedsYou as NeedsYouData } from "@/lib/needs-you";
import { dueLabel, localToday, MAX_TODO_TITLE, TODOS_CHANGED_EVENT, type DueWords, type TodoItem } from "@/lib/todos";
import { cn } from "@/lib/utils";

interface Copy extends DueWords {
  title: string;
  approvals: (count: number) => string;
  failed: string;
  timedOut: string;
  addTodo: string;
  placeholder: string;
  markDone: string;
  markOpen: string;
  remove: string;
}

const COPY: Record<AppLocale, Copy> = {
  en: {
    title: "Needs you", approvals: (n) => (n === 1 ? "1 approval waiting" : `${n} approvals waiting`), failed: "Failed", timedOut: "Timed out",
    addTodo: "Add a to-do", placeholder: "What do you need to do?", markDone: "Mark done", markOpen: "Mark not done", remove: "Remove to-do",
    overdue: "Overdue", today: "Today", tomorrow: "Tomorrow",
  },
  ko: {
    title: "확인 필요", approvals: (n) => `승인 대기 ${n}건`, failed: "실패", timedOut: "시간 초과",
    addTodo: "할 일 추가", placeholder: "무엇을 해야 하나요?", markDone: "완료로 표시", markOpen: "미완료로 표시", remove: "할 일 삭제",
    overdue: "기한 지남", today: "오늘", tomorrow: "내일",
  },
  ja: {
    title: "要対応", approvals: (n) => `承認待ち ${n} 件`, failed: "失敗", timedOut: "タイムアウト",
    addTodo: "ToDo を追加", placeholder: "何をする必要がありますか？", markDone: "完了にする", markOpen: "未完了に戻す", remove: "ToDo を削除",
    overdue: "期限切れ", today: "今日", tomorrow: "明日",
  },
  zh: {
    title: "待你处理", approvals: (n) => `${n} 项待审批`, failed: "失败", timedOut: "超时",
    addTodo: "添加待办", placeholder: "你需要做什么？", markDone: "标记为完成", markOpen: "标记为未完成", remove: "删除待办",
    overdue: "已逾期", today: "今天", tomorrow: "明天",
  },
};

/** How long a ticked to-do stays (struck through, undoable) before it leaves the list. */
const DONE_LINGER_MS = 1500;

interface NeedsYouProps {
  locale: AppLocale;
  pendingApprovals: number;
  running: readonly ActiveRun[];
  /** New to-dos are added to this Space (null = General). */
  activeSpaceId: string | null;
  onNavigate?: () => void;
}

/**
 * The sidebar's "Needs you" list: approvals waiting, workflows that just
 * failed, what's running, and open to-dos (tick to complete, or add one).
 */
export function NeedsYou({ locale, pendingApprovals, running, activeSpaceId, onNavigate }: NeedsYouProps) {
  const copy = COPY[locale];
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [failed, setFailed] = useState<FailedWorkflow[]>([]);
  const [today, setToday] = useState<string | null>(null);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const timers = useRef(new Map<string, number>());
  const doneRef = useRef(done);
  useEffect(() => { doneRef.current = done; }, [done]);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void fetch("/api/needs-you", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null))
        .then((data: NeedsYouData | null) => {
          if (cancelled || !data) return;
          setToday(localToday(new Date()));
          if (Array.isArray(data.todos)) {
            // Keep ticked items still lingering (and undoable) even though the server no longer lists them.
            setTodos((current) => {
              const lingering = current.filter((todo) => doneRef.current.has(todo.id) && !data.todos.some((item) => item.id === todo.id));
              return [...data.todos, ...lingering];
            });
          }
          if (Array.isArray(data.failedWorkflows)) setFailed(data.failedWorkflows);
        })
        .catch(() => {});
    };
    load();
    window.addEventListener("focus", load);
    window.addEventListener(TODOS_CHANGED_EVENT, load);
    return () => { cancelled = true; window.removeEventListener("focus", load); window.removeEventListener(TODOS_CHANGED_EVENT, load); };
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => { for (const timer of pending.values()) window.clearTimeout(timer); };
  }, []);

  const patch = (id: string, isDone: boolean) =>
    fetch(`/api/todos/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ done: isDone }) })
      .then((r) => r.ok);

  const toggle = (todo: TodoItem) => {
    const wasDone = done.has(todo.id);
    window.clearTimeout(timers.current.get(todo.id));
    timers.current.delete(todo.id);
    setDone((current) => {
      const next = new Set(current);
      if (wasDone) next.delete(todo.id); else next.add(todo.id);
      return next;
    });
    void patch(todo.id, !wasDone).then((ok) => {
      if (!ok) {
        setDone((current) => { const next = new Set(current); if (wasDone) next.add(todo.id); else next.delete(todo.id); return next; });
        return;
      }
      if (wasDone) return;
      timers.current.set(todo.id, window.setTimeout(() => {
        timers.current.delete(todo.id);
        setTodos((current) => current.filter((item) => item.id !== todo.id));
        setDone((current) => { const next = new Set(current); next.delete(todo.id); return next; });
        window.dispatchEvent(new Event(TODOS_CHANGED_EVENT));
      }, DONE_LINGER_MS));
    }).catch(() => {});
  };

  const remove = (todo: TodoItem) => {
    setTodos((current) => current.filter((item) => item.id !== todo.id));
    void fetch(`/api/todos/${encodeURIComponent(todo.id)}`, { method: "DELETE" })
      .then((r) => { if (!r.ok) setTodos((current) => [todo, ...current]); })
      .catch(() => setTodos((current) => [todo, ...current]));
  };

  const add = () => {
    const title = draft.replace(/\s+/g, " ").trim();
    if (!title) { setAdding(false); return; }
    setDraft("");
    // Put the text back if it couldn't be saved (e.g. before migration 028 is applied).
    const restore = () => setDraft((current) => current || title);
    void fetch("/api/todos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, projectId: activeSpaceId }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { todo?: TodoItem } | null) => { if (data?.todo) setTodos((current) => [...current, data.todo!]); else restore(); })
      .catch(restore);
  };

  const item = "flex min-h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] text-zinc-700 hover:bg-zinc-900/[0.04] dark:text-zinc-300 dark:hover:bg-white/[0.04]";

  return (
    <section aria-label={copy.title} className="flex flex-col gap-0.5">
      <span className="px-2.5 pb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">{copy.title}</span>

      {pendingApprovals > 0 && (
        <Link href="/approvals" onClick={onNavigate} className={cn(item, "font-medium text-brand-800 dark:text-brand-200")}>
          <CircleCheck className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{copy.approvals(pendingApprovals)}</span>
        </Link>
      )}

      {failed.map((run) => (
        <Link key={run.runId} href="/workflows" onClick={onNavigate} title={run.title} className={item}>
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{run.title}</span>
          <span className="shrink-0 text-[11px] text-amber-700 dark:text-amber-300">{run.status === "timeout" ? copy.timedOut : copy.failed}</span>
        </Link>
      ))}

      {running.map((run) => (
        <Link key={run.id} href={run.href} onClick={onNavigate} title={run.label} className={item}>
          <span className="flex w-4 shrink-0 justify-center" aria-hidden><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" /></span>
          <span className="min-w-0 flex-1 truncate">{run.label}</span>
        </Link>
      ))}

      <ul className="flex flex-col gap-0.5">
        {todos.map((todo) => {
          const isDone = done.has(todo.id);
          const due = todo.dueOn && today ? dueLabel(todo.dueOn, today, copy, locale) : null;
          return (
            <li key={todo.id} className={cn(item, "group relative")}>
              <button type="button" role="checkbox" aria-checked={isDone} aria-label={`${isDone ? copy.markOpen : copy.markDone}: ${todo.title}`} onClick={() => toggle(todo)}
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors",
                  isDone ? "border-brand-600 bg-brand-600 text-white" : "border-zinc-300 hover:border-brand-500 dark:border-zinc-600",
                )}>
                {isDone && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
              </button>
              <span title={todo.title} className={cn("min-w-0 flex-1 truncate", isDone && "text-zinc-400 line-through dark:text-zinc-500")}>{todo.title}</span>
              {due && !isDone && (
                <span className={cn("shrink-0 text-[11px] tabular-nums", todo.dueOn! <= today! ? "font-medium text-brand-700 dark:text-brand-300" : "text-zinc-500 dark:text-zinc-400")}>{due}</span>
              )}
              <button type="button" aria-label={`${copy.remove}: ${todo.title}`} onClick={() => remove(todo)}
                className="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded bg-zinc-100 text-zinc-500 opacity-0 hover:text-zinc-900 focus-visible:opacity-100 group-hover:opacity-100 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100">
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>

      {adding ? (
        <form onSubmit={(event) => { event.preventDefault(); add(); }} className="px-1">
          <input autoFocus value={draft} maxLength={MAX_TODO_TITLE} placeholder={copy.placeholder} aria-label={copy.addTodo}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => { if (!draft.trim()) setAdding(false); }}
            onKeyDown={(event) => { if (event.key === "Escape") { setDraft(""); setAdding(false); } }}
            className="h-8 w-full rounded-md border border-zinc-200 bg-white px-2 text-[13px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-brand-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100" />
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className={cn(item, "text-zinc-500 dark:text-zinc-400")}>
          <Plus className="h-4 w-4 shrink-0" aria-hidden />
          <span>{copy.addTodo}</span>
        </button>
      )}
    </section>
  );
}
