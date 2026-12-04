"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, FileText, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { decodeIdentifierEntities } from "@/lib/docs/decode-entities";
import { cn } from "@/lib/utils";

export interface DocsTableItem {
  id: string;
  title: string;
  folder: string | null;
  updated_at: string;
  preview?: string;
  shared?: boolean;
}

type SortKey = "title" | "folder" | "updated";
interface Sort { key: SortKey; dir: "asc" | "desc" }

const PAGE_SIZE = 25;

function folderLabel(folder: string | null): string {
  if (!folder) return "—";
  return folder === "wiki" ? "Wiki" : decodeIdentifierEntities(folder);
}

/** Body text without leading markdown markers, or the title the body opens with. */
function previewText(preview: string | undefined, title: string): string {
  let text = (preview ?? "").replace(/^[#>*\-\s]+/, "").trim();
  if (text.toLowerCase().startsWith(title.toLowerCase())) text = text.slice(title.length).replace(/^[\s—:|-]+/, "");
  return text;
}

/** Today → time, this year → "4 Dec", older → "4 Dec 2025". */
export function formatUpdated(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/**
 * Every doc as a sortable, filterable table: the Docs page's view when no doc
 * is open. Rows open the doc in the editor.
 */
export function DocsTable({
  docs,
  onCreate,
  onSelect,
  onBrowse,
}: {
  docs: readonly DocsTableItem[];
  onCreate: () => void;
  onSelect: (id: string) => void;
  onBrowse: () => void;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "updated", dir: "desc" });
  const [limit, setLimit] = useState(PAGE_SIZE);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? docs.filter((doc) => `${doc.title} ${doc.folder ?? ""} ${doc.preview ?? ""}`.toLowerCase().includes(q))
      : [...docs];
    const factor = sort.dir === "asc" ? 1 : -1;
    return filtered.sort((a, b) => {
      if (sort.key === "updated") return factor * (Date.parse(a.updated_at) - Date.parse(b.updated_at));
      const left = sort.key === "title" ? a.title : folderLabel(a.folder);
      const right = sort.key === "title" ? b.title : folderLabel(b.folder);
      return factor * left.localeCompare(right, undefined, { sensitivity: "base" });
    });
  }, [docs, query, sort]);

  const visible = rows.slice(0, limit);

  const toggleSort = (key: SortKey) =>
    setSort((current) => current.key === key
      ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
      : { key, dir: key === "updated" ? "desc" : "asc" });

  const header = (key: SortKey, label: string, className?: string) => {
    const active = sort.key === key;
    const Arrow = sort.dir === "asc" ? ArrowUp : ArrowDown;
    return (
      <th scope="col" aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={cn("px-3 py-2.5 font-medium", className)}>
        <button type="button" onClick={() => toggleSort(key)}
          className={cn("inline-flex items-center gap-1 rounded hover:text-zinc-900 dark:hover:text-zinc-100", active && "text-zinc-900 dark:text-zinc-100")}>
          {label}
          {active && <Arrow className="h-3 w-3" aria-hidden />}
        </button>
      </th>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[1.75rem] font-semibold leading-tight tracking-[-0.01em] text-zinc-950 dark:text-zinc-50">Docs</h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Everything Hada has written for you, plus your own notes.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="md:hidden" onClick={onBrowse}>
              <FileText className="mr-1.5 h-3.5 w-3.5" aria-hidden />Folders
            </Button>
            <Button size="sm" onClick={onCreate} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" aria-hidden />New doc
            </Button>
          </div>
        </div>

        {docs.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-zinc-300 px-6 py-14 text-center dark:border-zinc-700">
            <FileText className="h-6 w-6 text-zinc-400" aria-hidden />
            <div>
              <p className="font-medium text-zinc-800 dark:text-zinc-200">No docs yet</p>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Ask Hada for a brief or a plan in Chat and it lands here, or start one yourself.</p>
            </div>
            <Button size="sm" onClick={onCreate} className="mt-1 gap-1.5"><Plus className="h-3.5 w-3.5" aria-hidden />New doc</Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex h-9 w-full max-w-xs items-center gap-2 rounded-md border border-zinc-200 bg-white px-2.5 text-zinc-500 focus-within:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <Search className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="sr-only">Filter docs</span>
                <input value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE_SIZE); }} placeholder="Filter by title, folder or text"
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-zinc-900 outline-none placeholder:text-zinc-500 dark:text-zinc-100" />
              </label>
              <span className="ml-auto text-[13px] tabular-nums text-zinc-600 dark:text-zinc-400" aria-live="polite">
                {query ? `${rows.length} of ${docs.length} docs` : `${docs.length} ${docs.length === 1 ? "doc" : "docs"}`}
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <table className="w-full min-w-[600px] table-fixed border-collapse text-[13.5px]">
                <colgroup>
                  <col />
                  <col className="w-[22%]" />
                  <col className="w-28" />
                  <col className="w-28" />
                </colgroup>
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-left text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
                    {header("title", "Title", "pl-4")}
                    {header("folder", "Folder")}
                    <th scope="col" className="px-3 py-2.5 font-medium">Access</th>
                    {header("updated", "Updated", "pr-4")}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((doc) => (
                    <tr key={doc.id} className="border-b border-zinc-100 last:border-b-0 hover:bg-zinc-50 dark:border-zinc-800/70 dark:hover:bg-zinc-950/40">
                      <td className="py-2.5 pl-4 pr-3">
                        <button type="button" onClick={() => onSelect(doc.id)} className="flex w-full min-w-0 items-start gap-2.5 text-left">
                          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-zinc-900 hover:text-brand-700 dark:text-zinc-100 dark:hover:text-brand-300">{decodeIdentifierEntities(doc.title)}</span>
                            {previewText(doc.preview, doc.title) ? <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{previewText(doc.preview, doc.title)}</span> : null}
                          </span>
                        </button>
                      </td>
                      <td className="truncate whitespace-nowrap px-3 py-2.5 text-zinc-700 dark:text-zinc-300">{folderLabel(doc.folder)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span className={cn(
                          "inline-block rounded-full border px-2 py-0.5 text-xs",
                          doc.shared
                            ? "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-900 dark:bg-brand-950/40 dark:text-brand-200"
                            : "border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400",
                        )}>{doc.shared ? "Shared link" : "Private"}</span>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pl-3 pr-4 tabular-nums text-zinc-600 dark:text-zinc-400">{formatUpdated(doc.updated_at)}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-zinc-600 dark:text-zinc-400">No docs match “{query.trim()}”.</td></tr>
                  )}
                </tbody>
              </table>
              {rows.length > limit && (
                <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-2.5 text-[12.5px] text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                  <span className="tabular-nums">Showing {visible.length} of {rows.length}</span>
                  <Button size="sm" variant="outline" onClick={() => setLimit((n) => n + PAGE_SIZE)}>Show more</Button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
