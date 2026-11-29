"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUpRight, Bookmark, Check, X } from "lucide-react";
import Link from "next/link";
import { MermaidDiagram } from "@/components/chat/mermaid-diagram";
import { InlineChart } from "@/components/chat/inline-chart";
import { RichMessageContent } from "@/components/chat/rich-message-content";
import { SaveToDocModal } from "@/components/chat/save-to-doc-modal";
import { cn } from "@/lib/utils";

export interface ArtifactData {
  id?: string;
  type: "response" | "document";
  title: string;
  content?: string;
  loading?: boolean;
  statusText?: string;
  /** Reveal the content as if being written (set when Hada is writing it live). */
  reveal?: boolean;
  visuals?: Array<{ type: "mermaid" | "chart"; code: string }>;
}

interface ArtifactPanelProps {
  artifact: ArtifactData;
  onClose: () => void;
  /** Eyebrow context, e.g. the active Space's name. */
  contextLabel?: string;
}

const REVEAL_MS = 1400;
const REVEAL_TICK_MS = 40;

/**
 * Progressively reveal `content` while Hada is writing it, so the document
 * visibly comes together. Returns the full text when not revealing or when the
 * user prefers reduced motion.
 */
function useRevealedText(key: string, content: string, reveal: boolean): { text: string; done: boolean } {
  const [state, setState] = useState<{ key: string; length: number }>({ key: "", length: 0 });
  const shouldAnimate = reveal && content.length > 0;

  useEffect(() => {
    if (!shouldAnimate) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const step = Math.max(24, Math.ceil(content.length / (REVEAL_MS / REVEAL_TICK_MS)));
    const timer = window.setInterval(() => {
      setState((prev) => {
        const length = Math.min(content.length, (prev.key === key ? prev.length : 0) + step);
        if (length >= content.length) window.clearInterval(timer);
        return { key, length };
      });
    }, REVEAL_TICK_MS);
    return () => window.clearInterval(timer);
  }, [key, content.length, shouldAnimate]);

  if (!shouldAnimate) return { text: content, done: true };
  if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return { text: content, done: true };
  }
  const length = state.key === key ? state.length : 0;
  // Cut at a word boundary so half-words don't flicker in.
  const cut = length >= content.length ? content.length : Math.max(0, content.lastIndexOf(" ", length));
  return { text: content.slice(0, cut), done: cut >= content.length };
}

/** Drop a leading `# Title` that repeats the panel title. */
function stripDuplicateTitle(content: string, title: string): string {
  const match = content.match(/^\s*#\s+(.+?)\s*\n/);
  if (match && match[1].replace(/[*_`]/g, "").trim().toLowerCase() === title.trim().toLowerCase()) {
    return content.slice(match[0].length);
  }
  return content;
}

function DocumentBody({ content }: { content: string }) {
  return (
    <div className="min-w-0 text-[15.5px] leading-[1.75] text-zinc-800 [overflow-wrap:anywhere] dark:text-zinc-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h2 className="font-display mb-3 mt-9 text-[1.6rem] leading-tight text-zinc-950 first:mt-0 dark:text-zinc-50">{children}</h2>,
          h2: ({ children }) => <h3 className="mb-2 mt-8 text-xs font-semibold uppercase tracking-[0.12em] text-brand-700 first:mt-0 dark:text-brand-300">{children}</h3>,
          h3: ({ children }) => <h4 className="mb-1.5 mt-6 font-semibold text-zinc-950 first:mt-0 dark:text-zinc-50">{children}</h4>,
          h4: ({ children }) => <h5 className="mb-1 mt-5 font-semibold text-zinc-900 dark:text-zinc-100">{children}</h5>,
          p: ({ children }) => <p className="mb-4 last:mb-0">{children}</p>,
          ul: ({ children }) => <ul className="mb-4 list-disc space-y-1.5 pl-5 marker:text-zinc-400">{children}</ul>,
          ol: ({ children }) => <ol className="mb-4 list-decimal space-y-1.5 pl-5 marker:text-zinc-500">{children}</ol>,
          li: ({ children }) => <li className="pl-1">{children}</li>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline decoration-brand-500/40 underline-offset-2 hover:decoration-brand-700 dark:text-brand-300">
              {children}
            </a>
          ),
          blockquote: ({ children }) => <blockquote className="mb-4 border-l-2 border-brand-500 pl-4 font-display text-lg italic text-zinc-700 dark:text-zinc-300">{children}</blockquote>,
          hr: () => <hr className="my-8 border-zinc-200 dark:border-zinc-800" />,
          strong: ({ children }) => <strong className="font-semibold text-zinc-950 dark:text-zinc-50">{children}</strong>,
          code: ({ children }) => <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[0.85em] dark:bg-zinc-800">{children}</code>,
          pre: ({ children }) => <pre className="mb-4 overflow-x-auto rounded-md bg-zinc-100 p-3 text-sm dark:bg-zinc-800 [&_code]:bg-transparent [&_code]:p-0">{children}</pre>,
          table: ({ children }) => (
            <div className="mb-4 overflow-x-auto">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border-b border-zinc-300 px-3 py-2 text-left font-semibold dark:border-zinc-700">{children}</th>,
          td: ({ children }) => <td className="border-b border-zinc-200 px-3 py-2 align-top dark:border-zinc-800">{children}</td>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

function StatusLine({ artifact, writing }: { artifact: ArtifactData; writing: boolean }): ReactNode {
  if (writing) {
    return (
      <span className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400" role="status">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" aria-hidden />
        {artifact.statusText || "Writing"}
      </span>
    );
  }
  if (artifact.type === "document" && artifact.id) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400" role="status">
        <Check className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" strokeWidth={2.5} aria-hidden />
        Saved to Docs
      </span>
    );
  }
  return null;
}

export function ArtifactPanel({ artifact, onClose, contextLabel }: ArtifactPanelProps) {
  const [showSaveModal, setShowSaveModal] = useState(false);
  const isDoc = artifact.type === "document";
  const rawContent = artifact.content ?? "";
  const content = useMemo(() => (isDoc ? stripDuplicateTitle(rawContent, artifact.title) : rawContent), [isDoc, rawContent, artifact.title]);
  // Keyed by title, not id: the id arrives mid-reveal when the doc is saved.
  const revealKey = artifact.title;
  const revealed = useRevealedText(revealKey, content, Boolean(artifact.reveal));
  const writing = Boolean(artifact.loading) || !revealed.done;
  const eyebrow = [contextLabel, isDoc ? "Doc" : "Canvas"].filter(Boolean).join(" · ");

  return (
    <>
      <motion.div
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 24 }}
        transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
        className="flex h-full flex-col border-l border-zinc-200 bg-zinc-100/60 dark:border-zinc-800 dark:bg-zinc-900/40"
      >
        <div className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-4 dark:border-zinc-800">
          <StatusLine artifact={artifact} writing={writing} />
          <div className="ml-auto flex items-center gap-1">
            {isDoc && artifact.id ? (
              <Link
                href={`/docs?id=${artifact.id}`}
                target="_blank"
                className="flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-900/[0.05] hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-zinc-50"
              >
                Open in Docs
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            ) : !isDoc && content ? (
              <button
                type="button"
                onClick={() => setShowSaveModal(true)}
                className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-900/[0.05] hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-zinc-50"
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden />
                Save to Docs
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-900/[0.05] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
              aria-label="Close document panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-8">
          <article className="mx-auto w-full max-w-[680px] border border-zinc-200 bg-white px-6 py-8 shadow-[0_1px_0_rgb(26_23_20/0.04)] sm:px-10 sm:py-11 dark:border-zinc-800 dark:bg-zinc-950">
            {eyebrow ? (
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">{eyebrow}</p>
            ) : null}
            <h1 className="font-display mb-7 mt-2 text-[2rem] leading-[1.12] text-zinc-950 dark:text-zinc-50">{artifact.title}</h1>

            {revealed.text ? (
              isDoc ? <DocumentBody content={revealed.text} /> : <RichMessageContent content={revealed.text} isStreaming={false} />
            ) : null}

            {writing ? (
              <div aria-hidden className={cn("flex flex-col gap-2.5", revealed.text ? "mt-3" : "")}>
                {revealed.text ? (
                  <span className="inline-block h-[1.1em] w-0.5 animate-pulse bg-brand-500" />
                ) : (
                  <>
                    <span className="h-2.5 w-[38%] animate-pulse bg-zinc-200/80 dark:bg-zinc-800" />
                    <span className="h-2.5 w-[92%] animate-pulse bg-zinc-100 dark:bg-zinc-800/60" />
                    <span className="h-2.5 w-[84%] animate-pulse bg-zinc-100 dark:bg-zinc-800/60" />
                    <span className="h-2.5 w-[70%] animate-pulse bg-zinc-100 dark:bg-zinc-800/60" />
                  </>
                )}
              </div>
            ) : null}

            {!writing && artifact.visuals && artifact.visuals.length > 0 ? (
              <div className="mt-6 space-y-4">
                {artifact.visuals.map((visual, i) => (
                  <div key={i} className="w-full">
                    {visual.type === "mermaid" ? <MermaidDiagram chart={visual.code} /> : <InlineChart code={visual.code} />}
                  </div>
                ))}
              </div>
            ) : null}
          </article>
        </div>
      </motion.div>

      {showSaveModal && <SaveToDocModal content={rawContent} onClose={() => setShowSaveModal(false)} />}
    </>
  );
}

/**
 * Small screens: the side panel doesn't fit, so show a slim bar under the header
 * that expands into a full-screen sheet.
 */
export function ArtifactMobileSheet({ artifact, onClose, contextLabel }: ArtifactPanelProps) {
  const [open, setOpen] = useState(false);
  const writing = Boolean(artifact.loading);

  return (
    <div className="md:hidden">
      <div className="fixed inset-x-3 top-[64px] z-20 flex items-stretch gap-1 rounded-md border border-zinc-200 bg-white shadow-[0_8px_24px_-12px_rgb(26_23_20/0.25)] dark:border-zinc-800 dark:bg-zinc-900">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Open document: ${artifact.title}`}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md px-3 text-left"
        >
          <span className="flex h-8 w-6 shrink-0 flex-col gap-[3px] border border-zinc-200 p-1 dark:border-zinc-700" aria-hidden>
            <span className="h-[3px] w-3/4 bg-zinc-900 dark:bg-zinc-200" />
            <span className="h-[2px] w-full bg-zinc-200 dark:bg-zinc-700" />
            <span className="h-[2px] w-2/3 bg-brand-500" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="font-display block truncate text-[15px]">{artifact.title}</span>
            <span className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              {writing ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" aria-hidden /> : null}
              {writing ? artifact.statusText || "Writing" : "Tap to read"}
            </span>
          </span>
        </button>
        <button type="button" onClick={onClose} aria-label="Close document"
          className="flex w-11 shrink-0 items-center justify-center text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {open ? (
        <div className="fixed inset-0 z-50 bg-zinc-50 dark:bg-zinc-950" role="dialog" aria-modal="true" aria-label={artifact.title}>
          <ArtifactPanel artifact={artifact} contextLabel={contextLabel} onClose={() => setOpen(false)} />
        </div>
      ) : null}
    </div>
  );
}
