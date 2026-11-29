"use client";

import { useEffect, useId, useRef } from "react";
import { ArrowRight, X } from "lucide-react";
import type { LandingSample } from "@/components/landing/landing-samples";

interface SampleDialogProps {
  sample: LandingSample | null;
  /** Shown above the document, e.g. the task that produced it. */
  task: string;
  meta: string;
  note: string;
  closeLabel: string;
  tryLabel: string;
  onTry: () => void;
  onClose: () => void;
}

/** A sample result laid out like a Hada doc, in a native modal dialog (focus trap, Esc and backdrop for free). */
export function SampleDialog({ sample, task, meta, note, closeLabel, tryLabel, onTry, onClose }: SampleDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (sample && !dialog.open) dialog.showModal?.();
    if (!sample && dialog.open) dialog.close?.();
  }, [sample]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl rounded-xl border border-zinc-900/15 bg-zinc-50 p-0 text-zinc-950 shadow-2xl backdrop:bg-zinc-950/50"
    >
      {sample && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-zinc-900/10 px-5 py-4 sm:px-7">
            <p className="text-sm text-zinc-600">“{task}”</p>
            <button type="button" onClick={onClose} aria-label={closeLabel} className="-mr-2 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-900/[0.06] hover:text-zinc-950">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-6 sm:px-7">
            <article className="rounded-lg border border-zinc-900/10 bg-white px-5 py-6 sm:px-8 sm:py-8">
              <p className="text-xs text-zinc-500">{meta}</p>
              <h2 id={titleId} className="font-display mt-2 text-2xl leading-tight sm:text-3xl">{sample.title}</h2>
              {sample.sections.map((section) => (
                <section key={section.heading} className="mt-6">
                  <h3 className="text-[15px] font-semibold">{section.heading}</h3>
                  <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-zinc-700">
                    {section.lines.map((line) => (
                      <li key={line} className="flex gap-2.5"><span aria-hidden className="mt-[0.6em] h-1 w-1 shrink-0 rounded-full bg-brand-500" />{line}</li>
                    ))}
                  </ul>
                </section>
              ))}
              {sample.sources && (
                <ol className="mt-7 space-y-1 border-t border-zinc-900/10 pt-4 text-[13px] text-zinc-500">
                  {sample.sources.map((source, i) => <li key={source}>[{i + 1}] {source}</li>)}
                </ol>
              )}
            </article>
            <p className="mt-4 text-[13px] text-zinc-500">{note}</p>
          </div>
          <div className="flex justify-end border-t border-zinc-900/10 px-5 py-3 sm:px-7">
            <button type="button" onClick={onTry} className="flex min-h-10 items-center gap-2 rounded-md bg-zinc-900 px-4 text-sm font-medium text-zinc-50 hover:bg-zinc-800">
              {tryLabel}<ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
