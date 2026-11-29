"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { UnreadSourceInfo } from "@/lib/types/database";

interface UnreadSourcesNoteProps {
  sources: UnreadSourceInfo[];
  disabled?: boolean;
  onRetry: (prompt: string) => void;
}

/**
 * Says plainly, under the reply, which pages Hada couldn't open, so a
 * "completed with warnings" run never looks like a clean one. Retry is only
 * offered when it could plausibly work (timeouts, rate limits, server errors);
 * a site that blocks automated access will block it again.
 */
export function UnreadSourcesNote({ sources, disabled, onRetry }: UnreadSourcesNoteProps) {
  if (!sources.length) return null;

  const count = sources.length;
  const retryable = sources.filter((source) => source.retryable);
  const anyCited = sources.some((source) => source.cited);
  const heading =
    count === 1 ? "1 page couldn't be read" : `${count} pages couldn't be read`;
  const consequence = anyCited
    ? "Anything cited from them comes from the search result only."
    : count === 1
      ? "Its content wasn't used."
      : "Their content wasn't used.";

  const handleRetry = () => {
    const urls = retryable.map((source) => source.url).join("\n");
    onRetry(
      retryable.length === 1
        ? `Try reading this page again and update your answer if it changes anything:\n${urls}`
        : `Try reading these pages again and update your answer if they change anything:\n${urls}`,
    );
  };

  return (
    <div
      role="note"
      className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-sm text-zinc-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-zinc-300"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <p>
            <span className="font-medium text-zinc-900 dark:text-zinc-100">{heading}.</span>{" "}
            {consequence}
          </p>
          <ul className="mt-1.5 space-y-0.5 text-zinc-600 dark:text-zinc-400">
            {sources.map((source) => (
              <li key={source.url} className="min-w-0 [overflow-wrap:anywhere]">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
                >
                  {source.site}
                </a>{" "}
                — {source.reason}
                {source.cited ? " (cited from search result)" : ""}
              </li>
            ))}
          </ul>
          {retryable.length ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={handleRetry}
              className="mt-2 h-7 gap-1.5 px-2.5 text-xs"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden />
              {retryable.length === count ? "Try again" : `Try the ${retryable.length} that might work`}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
