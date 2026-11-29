import type { UnreadSourceInfo } from "@/lib/types/database";

/**
 * Per-run record of which web sources the agent actually saw.
 *
 * `web_search` registers results (title, site, published date when the
 * provider gives one); `web_fetch` marks pages as read or failed. Document
 * tools use the ledger to label each cited source honestly, and the run
 * summary uses it to tell the user which pages couldn't be opened.
 *
 * Nothing here is model-authored: site comes from the URL's hostname and the
 * date only from the search provider, so the labels can't be hallucinated.
 */

export type SourceStatus = "read" | "failed" | "found";

export interface SourceRecord {
  url: string;
  site: string;
  title?: string;
  publishedAt?: string | null;
  status: SourceStatus;
  /** Plain-words failure reason from web_fetch. */
  reason?: string;
  /** Whether trying again could plausibly succeed (timeouts, 429, 5xx). */
  retryable?: boolean;
}

export type UnreadSource = UnreadSourceInfo;

/** Validate unread sources read back from message metadata or an SSE event. */
export function parseUnreadSources(value: unknown): UnreadSource[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const parsed = value.flatMap((item): UnreadSource[] => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    if (typeof record.url !== "string" || typeof record.reason !== "string") return [];
    return [{
      url: record.url,
      site: typeof record.site === "string" ? record.site : siteOf(record.url),
      reason: record.reason,
      retryable: record.retryable === true,
      cited: record.cited === true,
    }];
  });
  return parsed.length ? parsed : undefined;
}

export class SourceLedger {
  private readonly records = new Map<string, SourceRecord>();

  recordSearchResults(results: Array<{ url: string; title?: string; publishedAt?: string | null }>): void {
    for (const result of results) {
      const key = normalizeSourceUrl(result.url);
      if (!key) continue;
      const existing = this.records.get(key);
      if (existing) {
        existing.title ??= result.title;
        existing.publishedAt ??= result.publishedAt ?? null;
        continue;
      }
      this.records.set(key, {
        url: result.url,
        site: siteOf(result.url),
        title: result.title,
        publishedAt: result.publishedAt ?? null,
        status: "found",
      });
    }
  }

  recordRead(url: string): void {
    const key = normalizeSourceUrl(url);
    if (!key) return;
    const existing = this.records.get(key);
    if (existing) {
      existing.status = "read";
      delete existing.reason;
      delete existing.retryable;
      return;
    }
    this.records.set(key, { url, site: siteOf(url), status: "read" });
  }

  recordFailure(url: string, reason: string, retryable: boolean): void {
    const key = normalizeSourceUrl(url);
    if (!key) return;
    const existing = this.records.get(key);
    // A later failure never downgrades a page that was read successfully.
    if (existing?.status === "read") return;
    if (existing) {
      existing.status = "failed";
      existing.reason = reason;
      existing.retryable = retryable;
      return;
    }
    this.records.set(key, { url, site: siteOf(url), status: "failed", reason, retryable });
  }

  get(url: string): SourceRecord | undefined {
    const key = normalizeSourceUrl(url);
    return key ? this.records.get(key) : undefined;
  }

  /** Pages web_fetch tried and couldn't open this run. */
  unread(citedText = ""): UnreadSource[] {
    const cited = new Set(extractUrls(citedText).map(normalizeSourceUrl).filter(Boolean));
    return [...this.records.entries()]
      .filter(([, record]) => record.status === "failed")
      .map(([key, record]) => ({
        url: record.url,
        site: record.site,
        reason: record.reason ?? "the page could not be opened",
        retryable: record.retryable ?? false,
        cited: cited.has(key),
      }));
  }
}

export function normalizeSourceUrl(raw: string): string {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    url.hash = "";
    for (const param of [...url.searchParams.keys()]) {
      if (/^utm_/i.test(param)) url.searchParams.delete(param);
    }
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();
    const path = url.pathname.replace(/\/+$/, "");
    return `${host}${path}${url.search}`;
  } catch {
    return "";
  }
}

export function siteOf(raw: string): string {
  try {
    return new URL(raw).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return raw;
  }
}

const URL_PATTERN = /https?:\/\/[^\s<>()\]"'`]+/gi;

function extractUrls(text: string): string[] {
  return (text.match(URL_PATTERN) ?? []).map((url) => url.replace(/[.,;:!?]+$/, ""));
}

// ---------------------------------------------------------------------------
// Document annotation
// ---------------------------------------------------------------------------

const SOURCES_HEADING = /^#{1,6}\s+(sources?|references?|citations?|further reading|bibliography)\b/i;
const ANY_HEADING = /^#{1,6}\s/;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+/;
const STATUS_LABELS = ["read", "search result only", "couldn't be opened", "not checked"] as const;
/** Matches a trailing annotation this module wrote, e.g. ` — _example.com · 4 Mar 2026 · read_`. */
const ANNOTATION_SUFFIX = new RegExp(
  `\\s+—\\s+_[^_]*·?\\s*(?:${STATUS_LABELS.map((label) => label.replace(/'/g, "['’]")).join("|")})_\\s*$`,
  "i",
);

/** Told to the model after labelling so a later full rewrite keeps the labels. */
export const SOURCE_LABEL_NOTE =
  "Hada labelled the Sources list with each site and whether the page was read. Keep those labels as-is if you rewrite the document.";

export interface AnnotationResult {
  content: string;
  annotated: number;
}

/**
 * Label each source line under a Sources/References heading with its site,
 * published date (only if the search provider gave one), and whether Hada
 * actually read the page this run.
 *
 * `previous` is the document's stored content: lines already labelled there
 * keep that label (keyed by URL), so an edit in a later run doesn't relabel
 * sources read earlier as "not checked". Idempotent.
 */
export function annotateSources(
  content: string,
  ledger: SourceLedger | undefined,
  previous?: string | null,
): AnnotationResult {
  const carried = previous ? collectAnnotations(previous) : new Map<string, string>();
  const lines = content.split("\n");
  let inSources = false;
  let inFence = false;
  let annotated = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (ANY_HEADING.test(line)) {
      inSources = SOURCES_HEADING.test(line);
      continue;
    }
    if (!inSources || !LIST_ITEM.test(line)) continue;

    const url = extractUrls(line)[0];
    if (!url) continue;
    const key = normalizeSourceUrl(url);
    if (!key) continue;

    const base = line.replace(ANNOTATION_SUFFIX, "");
    const fresh = ledger ? describe(url, ledger.get(url)) : null;
    const label = fresh && !fresh.endsWith("not checked") ? fresh : carried.get(key) ?? fresh;
    if (!label) continue;

    const next = `${base} — _${label}_`;
    if (next !== line) {
      lines[i] = next;
      annotated += 1;
    }
  }

  return { content: lines.join("\n"), annotated };
}

function collectAnnotations(content: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of content.split("\n")) {
    const match = line.match(ANNOTATION_SUFFIX);
    if (!match) continue;
    const url = extractUrls(line.slice(0, match.index))[0];
    const key = url ? normalizeSourceUrl(url) : "";
    const label = match[0].replace(/^\s+—\s+_/, "").replace(/_\s*$/, "");
    if (key) map.set(key, label);
  }
  return map;
}

function describe(url: string, record: SourceRecord | undefined): string {
  if (!record) return `${siteOf(url)} · not checked`;
  const parts = [record.site];
  const date = formatPublished(record.publishedAt);
  if (date) parts.push(date);
  parts.push(
    record.status === "read"
      ? "read"
      : record.status === "failed"
        ? "couldn't be opened"
        : "search result only",
  );
  return parts.join(" · ");
}

function formatPublished(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
