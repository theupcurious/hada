"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { ArrowRight, Check, FileText, Loader2 } from "lucide-react";
import { LANDING_COPY, type ExampleKind } from "@/components/landing/landing-copy";
import { LANDING_SAMPLES } from "@/components/landing/landing-samples";
import { SampleDialog } from "@/components/landing/sample-dialog";
import { useResolvedLocale } from "@/lib/hooks/use-resolved-locale";
import { savePendingTask, MAX_PENDING_TASK_LENGTH } from "@/lib/pending-task";
import { PLAN_LIMITS } from "@/lib/usage/plans";
import type { AppLocale } from "@/lib/i18n";
import { CONTACT_EMAIL } from "@/lib/site";
import { cn } from "@/lib/utils";

const FILTERS: Array<"all" | ExampleKind> = ["all", "research", "writing", "inbox", "recurring"];
const PLANS = ["free", "paid", "pro"] as const;

function isCjk(locale: AppLocale) {
  return locale !== "en";
}

/**
 * Types out the starter tasks one after another while the box is empty, so the
 * visitor sees what kind of thing to ask. Returns the text so far and which
 * starter it is.
 */
function useTypedExample(tasks: readonly string[], active: boolean) {
  const [state, setState] = useState({ index: 0, chars: 0 });
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      setState(({ index, chars }) => {
        const full = tasks[index]?.length ?? 0;
        if (chars < full) return { index, chars: Math.min(full, chars + 2) };
        if (chars < full + 50) return { index, chars: chars + 1 };
        return { index: (index + 1) % tasks.length, chars: 0 };
      });
    }, 45);
    return () => window.clearInterval(timer);
  }, [active, tasks]);
  const index = state.index % tasks.length;
  return { index, text: (tasks[index] ?? "").slice(0, state.chars) };
}

export default function Home() {
  const locale = useResolvedLocale();
  const copy = LANDING_COPY[locale];
  const router = useRouter();
  const reduceMotion = !!useReducedMotion();
  const [task, setTask] = useState("");
  const [focused, setFocused] = useState(false);
  const [closingTask, setClosingTask] = useState("");
  const [filter, setFilter] = useState<"all" | ExampleKind>("all");
  const [emptyHint, setEmptyHint] = useState(false);
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [openSample, setOpenSample] = useState<number | null>(null);
  const heroInputRef = useRef<HTMLTextAreaElement>(null);
  const starterTasks = useMemo(() => copy.starters.map((s) => s.task), [copy]);
  const typing = !task && !focused && !reduceMotion;
  const typed = useTypedExample(starterTasks, typing);
  const examples = copy.examples.filter((ex) => filter === "all" || ex.kind === filter);
  const display = isCjk(locale) ? "tracking-normal" : "tracking-[-0.02em]";

  /** Keep the task and send the visitor on: signup for new visitors, straight to chat if signed in (middleware redirects). */
  const start = (text: string) => {
    setStarting(true);
    savePendingTask(text);
    router.push("/auth/signup");
  };

  // Load the signup page early so "Start task" feels instant.
  useEffect(() => {
    router.prefetch?.("/auth/signup");
  }, [router]);

  // Coming back with the browser's Back button restores this page from cache; don't leave the button spinning.
  useEffect(() => {
    const reset = () => setStarting(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const fillTask = (text: string) => {
    setTask(text);
    setEmptyHint(false);
    const box = heroInputRef.current;
    if (!box) return;
    box.focus();
    window.requestAnimationFrame(() => box.setSelectionRange(text.length, text.length));
    box.scrollIntoView?.({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  };

  const submitHero = (event?: FormEvent) => {
    event?.preventDefault();
    if (!task.trim()) {
      setEmptyHint(true);
      heroInputRef.current?.focus();
      return;
    }
    start(task);
  };

  const onHeroKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submitHero();
    }
  };

  const activeStarter = task ? copy.starters.findIndex((s) => s.task === task) : typing ? typed.index : -1;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <header className="sticky top-0 z-30 border-b border-zinc-900/[0.08] bg-zinc-50/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-baseline gap-1.5" aria-label="Hada home">
            <span className="font-display text-2xl font-semibold">Hada</span>
            <span aria-hidden className="text-xs text-zinc-500">하다</span>
          </Link>
          <nav aria-label="Site" className="flex items-center gap-1 text-sm">
            <a href="#examples" className="hidden px-3 py-2.5 text-zinc-600 hover:text-zinc-950 sm:block">{copy.examplesNav}</a>
            <a href="#pricing" className="hidden px-3 py-2.5 text-zinc-600 hover:text-zinc-950 sm:block">{copy.pricingNav}</a>
            <Link href="/auth/login" className="px-3 py-2.5 text-zinc-600 hover:text-zinc-950">{copy.login}</Link>
            <Link href="/auth/signup" className="ml-1 rounded-md bg-zinc-900 px-4 py-2.5 font-medium text-zinc-50 hover:bg-zinc-800">{copy.getStarted}</Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero: the task box */}
        <section className="relative isolate overflow-hidden px-4 pb-14 pt-10 sm:px-6 sm:pb-24 sm:pt-24">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] bg-[radial-gradient(ellipse_70%_60%_at_50%_0%,rgba(194,65,12,0.11),transparent_70%)]" />
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <p className={cn("inline-flex items-center gap-2 rounded-full border border-brand-500/20 bg-white/70 px-3 py-1.5 text-[11px] font-semibold uppercase text-brand-700 sm:text-xs", isCjk(locale) ? "tracking-[0.04em]" : "tracking-[0.12em]")}>
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand-500" />{copy.eyebrow}
            </p>
            <h1 className={cn("font-display mt-5 text-[clamp(1.875rem,8.6vw,2.75rem)] leading-[1.08] sm:mt-6 sm:text-7xl", display)}>{copy.heroTitle}</h1>
            <p className="mt-4 max-w-[34ch] text-[15px] leading-6 text-zinc-600 [text-wrap:balance] sm:mt-5 sm:max-w-xl sm:text-lg sm:leading-relaxed">{copy.heroLead}</p>

            <form onSubmit={submitHero} className="mt-8 w-full rounded-xl border border-zinc-900/20 bg-white text-left shadow-[0_1px_0_rgba(26,23,20,0.04),0_18px_40px_-18px_rgba(26,23,20,0.28)] focus-within:border-zinc-600 sm:mt-11">
              <div className="relative">
                <label htmlFor="hero-task" className="sr-only">{copy.taskLabel}</label>
                <textarea
                  id="hero-task"
                  ref={heroInputRef}
                  value={task}
                  onChange={(e) => { setTask(e.target.value); setEmptyHint(false); }}
                  onKeyDown={onHeroKeyDown}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  maxLength={MAX_PENDING_TASK_LENGTH}
                  rows={2}
                  placeholder={typing ? "" : copy.starters[0].task}
                  className="block min-h-20 w-full resize-none bg-transparent px-4 pb-1 pt-4 text-base leading-relaxed text-zinc-950 outline-none placeholder:text-zinc-400 sm:min-h-[7.25rem] sm:px-6 sm:pb-2 sm:pt-5 sm:text-lg"
                />
                {typing && (
                  <div aria-hidden className="pointer-events-none absolute inset-0 px-4 pb-1 pt-4 text-base leading-relaxed text-zinc-500 sm:px-6 sm:pb-2 sm:pt-5 sm:text-lg">
                    {typed.text}
                    <span className="ml-0.5 inline-block h-5 w-0.5 translate-y-1 animate-pulse bg-brand-500" />
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 px-3 pb-3 pt-1 sm:pl-5">
                <button
                  type="button"
                  aria-expanded={spaceOpen}
                  aria-controls="space-hint"
                  onClick={() => setSpaceOpen((open) => !open)}
                  className={cn("flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm text-zinc-600 transition-colors hover:border-zinc-900/30 hover:text-zinc-950", spaceOpen ? "border-zinc-900/30 text-zinc-950" : "border-zinc-900/10")}
                >
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-zinc-400" />{copy.general}
                </button>
                <button type="submit" disabled={starting} aria-busy={starting} className="flex h-10 items-center gap-2 rounded-full bg-brand-500 px-4 shadow-[0_6px_16px_-8px_rgba(194,65,12,0.7)] sm:h-11 text-[15px] font-semibold text-white transition-colors hover:bg-brand-600 disabled:cursor-wait disabled:opacity-80 sm:px-5">
                  {starting ? <>{copy.starting}<Loader2 className="h-4 w-4 animate-spin" aria-hidden /></> : <>{copy.startTask}<ArrowRight className="h-4 w-4" aria-hidden /></>}
                </button>
              </div>
              {spaceOpen && (
                <p id="space-hint" className="border-t border-zinc-900/10 px-4 py-3 text-sm text-zinc-600 sm:px-5">{copy.spaceHint}</p>
              )}
            </form>
            <p role="status" aria-live="polite" className={cn("w-full text-center text-sm text-brand-700", emptyHint ? "mt-3" : "sr-only")}>
              {emptyHint ? copy.emptyHint : ""}
            </p>

            <div className="-mx-4 mt-5 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 pb-1 [mask-image:linear-gradient(to_right,black_85%,transparent)] [scrollbar-width:none] sm:mx-0 sm:w-auto sm:[mask-image:none] sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
              {copy.starters.map((starter, i) => (
                <button
                  key={starter.label}
                  type="button"
                  onClick={() => fillTask(starter.task)}
                  className={cn(
                    "min-h-10 shrink-0 rounded-full border px-4 text-sm transition-colors",
                    i === activeStarter
                      ? "border-zinc-900 bg-zinc-900 font-medium text-zinc-50"
                      : "border-zinc-900/15 bg-white text-zinc-900 hover:border-zinc-900/40",
                  )}
                >
                  {starter.label}
                </button>
              ))}
            </div>
            <p className="mt-6 max-w-[38ch] text-[13px] leading-5 text-zinc-500 [text-wrap:balance] sm:mt-5 sm:max-w-xl sm:text-sm">{copy.handoffNote}</p>
          </div>
        </section>

        {/* Examples */}
        <section id="examples" className="scroll-mt-16 border-t border-zinc-900/[0.08] bg-zinc-100 px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <p className={cn("text-xs font-semibold uppercase text-zinc-500", isCjk(locale) ? "tracking-[0.06em]" : "tracking-[0.16em]")}>{copy.examplesEyebrow}</p>
                <h2 className={cn("font-display mt-3 text-3xl leading-tight sm:text-[2.75rem]", display)}>{copy.examplesTitle}</h2>
              </div>
              <div role="group" aria-label={copy.filterLabel} className="flex shrink-0 flex-wrap gap-1 text-sm">
                {FILTERS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                    className={cn(
                      "min-h-10 shrink-0 rounded-md px-3.5 transition-colors",
                      filter === key ? "bg-zinc-900 font-medium text-zinc-50" : "text-zinc-600 hover:bg-zinc-900/[0.05] hover:text-zinc-950",
                    )}
                  >
                    {copy.filters[key]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {examples.map((ex) => (
                <article key={ex.task} className="flex flex-col gap-4 rounded-xl border border-zinc-900/10 bg-white p-5 transition-colors hover:border-zinc-900/30 sm:p-6">
                  <p className={cn("text-[0.6875rem] font-semibold uppercase text-brand-600", isCjk(locale) ? "tracking-[0.06em]" : "tracking-[0.14em]")}>{copy.kinds[ex.kind]}</p>
                  <p className="font-display text-xl leading-snug">“{ex.task}”</p>
                  <ol className="border-y border-zinc-900/10 py-1.5 text-sm text-zinc-600">
                    {ex.steps.map((step) => (
                      <li key={step} className="flex min-h-7 items-center gap-2.5">
                        <Check className="h-3.5 w-3.5 shrink-0 text-brand-600" strokeWidth={2.6} aria-hidden />{step}
                      </li>
                    ))}
                  </ol>
                  <div className="flex items-center gap-3">
                    <span aria-hidden className="flex h-11 w-[34px] shrink-0 flex-col gap-[3px] border border-zinc-900/15 bg-zinc-50 px-[5px] py-1.5">
                      <span className="h-[3px] w-4/5 bg-zinc-900" /><span className="h-0.5 bg-zinc-200" /><span className="h-0.5 w-[90%] bg-zinc-200" /><span className="h-0.5 w-[55%] bg-brand-500" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-semibold">{ex.result}</span>
                      <span className="block text-[13px] text-zinc-500">{ex.meta}</span>
                    </span>
                  </div>
                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenSample(copy.examples.indexOf(ex))}
                      className="flex min-h-10 items-center justify-center gap-2 rounded-md border border-zinc-900/20 bg-white text-sm font-medium text-zinc-900 transition-colors hover:border-zinc-900/50"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden />{copy.seeResult}
                    </button>
                    <button
                      type="button"
                      onClick={() => fillTask(ex.task)}
                      className="flex min-h-10 items-center justify-center gap-2 rounded-md border border-zinc-900 bg-zinc-900 text-sm font-medium text-zinc-50 transition-colors hover:bg-zinc-800"
                    >
                      {copy.tryThis}<ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section aria-labelledby="how-title" className="px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <h2 id="how-title" className="sr-only">{copy.howTitle}</h2>
            <ol className="grid gap-10 md:grid-cols-3 md:gap-12">
              {copy.how.map((item, i) => (
                <li key={item.title}>
                  <span className="font-display text-[15px] text-brand-600">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-2 text-xl font-semibold">{item.title}</h3>
                  <p className="mt-2 text-zinc-600">{item.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Trust */}
        <section aria-labelledby="trust-title" className="border-t border-zinc-900/[0.08] px-4 py-16 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-6xl">
            <h2 id="trust-title" className="font-display text-3xl tracking-tight sm:text-4xl">{copy.trustTitle}</h2>
            <ul className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-2">
              {copy.trust.map((item) => (
                <li key={item.title} className="border-t border-zinc-900/10 pt-4">
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="mt-1.5 text-zinc-600">{item.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-16 px-4 pb-16 sm:px-6 sm:pb-24">
          <div className="mx-auto grid max-w-6xl overflow-hidden rounded-xl border border-zinc-900/15 bg-white md:grid-cols-[1.2fr_repeat(3,1fr)]">
            <h2 className={cn("font-display border-b border-zinc-900/10 p-6 text-2xl leading-tight md:border-b-0 md:border-r md:p-7 md:text-[1.75rem]", display)}>{copy.pricingTitle}</h2>
            {PLANS.map((plan, i) => (
              <div key={plan} className={cn("p-6 md:p-7", i < PLANS.length - 1 && "border-b border-zinc-900/10 md:border-b-0 md:border-r")}>
                <p className="font-semibold">{PLAN_LIMITS[plan].label}</p>
                <p className={cn("mt-1 text-sm", plan === "free" ? "text-zinc-500" : "font-medium text-brand-700")}>
                  {plan === "free" ? copy.freePrice : copy.soonPrice}
                </p>
                <p className="mt-2 text-sm text-zinc-600">
                  {copy.tasksPerMonth(PLAN_LIMITS[plan].monthlyMessages.toLocaleString(locale))}
                  <br />
                  {copy.workflows(PLAN_LIMITS[plan].activeWorkflows)}
                </p>
                {plan === "free" && (
                  <Link href="/auth/signup" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-md bg-zinc-900 px-4 text-sm font-medium text-zinc-50 hover:bg-zinc-800">
                    {copy.startFree}<ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                )}
              </div>
            ))}
          </div>
          <p className="mx-auto mt-4 max-w-6xl text-sm text-zinc-500">{copy.messageNote}</p>
        </section>

        {/* Closing: the box again */}
        <section className="bg-zinc-900 px-4 py-20 text-zinc-50 sm:px-6 sm:py-24">
          <div className="mx-auto flex max-w-2xl flex-col sm:items-center sm:text-center">
            <h2 className={cn("font-display text-4xl leading-tight sm:text-5xl", display)}>{copy.closingTitle}</h2>
            <form
              onSubmit={(e) => { e.preventDefault(); if (closingTask.trim()) start(closingTask); }}
              className="mt-8 flex w-full flex-col gap-2 rounded-xl border border-zinc-50/20 bg-zinc-800 p-2 sm:flex-row sm:items-center sm:pl-5"
            >
              <label htmlFor="closing-task" className="sr-only">{copy.taskLabel}</label>
              <input
                id="closing-task"
                type="text"
                value={closingTask}
                onChange={(e) => setClosingTask(e.target.value)}
                maxLength={MAX_PENDING_TASK_LENGTH}
                required
                placeholder={copy.closingPlaceholder}
                className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base text-zinc-50 outline-none placeholder:text-zinc-400 sm:px-0"
              />
              <button type="submit" disabled={starting} aria-busy={starting} className="flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-300 px-5 text-[15px] font-semibold text-zinc-950 transition-colors hover:bg-brand-200 disabled:cursor-wait disabled:opacity-80">
                {starting ? <>{copy.starting}<Loader2 className="h-4 w-4 animate-spin" aria-hidden /></> : <>{copy.startTask}<ArrowRight className="h-4 w-4" aria-hidden /></>}
              </button>
            </form>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-900/10 px-4 py-7 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 text-sm text-zinc-500 sm:flex-row sm:justify-between">
          <p>{copy.footerTagline}</p>
          <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link href="/privacy" className="py-1 hover:text-zinc-950">{copy.privacy}</Link>
            <Link href="/terms" className="py-1 hover:text-zinc-950">{copy.terms}</Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className="py-1 hover:text-zinc-950">{copy.contact}</a>
            <span>© 2026 Hada</span>
          </nav>
        </div>
      </footer>

      <SampleDialog
        sample={openSample === null ? null : LANDING_SAMPLES[locale][openSample] ?? null}
        task={openSample === null ? "" : copy.examples[openSample]?.task ?? ""}
        meta={openSample === null ? "" : copy.examples[openSample]?.meta ?? ""}
        note={copy.sampleNote}
        closeLabel={copy.close}
        tryLabel={copy.tryThis}
        onTry={() => {
          const ex = openSample === null ? null : copy.examples[openSample];
          setOpenSample(null);
          if (ex) window.setTimeout(() => fillTask(ex.task), 0);
        }}
        onClose={() => setOpenSample(null)}
      />
    </div>
  );
}
