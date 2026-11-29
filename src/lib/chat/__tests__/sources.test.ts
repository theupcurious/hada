// @vitest-environment node
import { describe, expect, it } from "vitest";

import { annotateSources, normalizeSourceUrl, parseUnreadSources, SourceLedger } from "@/lib/chat/sources";

function ledgerFixture() {
  const ledger = new SourceLedger();
  ledger.recordSearchResults([
    { url: "https://www.jnto.go.jp/sakura", title: "Sakura forecast", publishedAt: "2026-03-04T00:00:00Z" },
    { url: "https://example.com/snippet-only", title: "Snippet" },
    { url: "https://batterydesign.net/cells", title: "Cells" },
  ]);
  ledger.recordRead("https://jnto.go.jp/sakura/?utm_source=x");
  ledger.recordFailure("https://batterydesign.net/cells", "the site closed the connection (likely blocks automated access)", false);
  return ledger;
}

const DOC = [
  "# Kyoto plan",
  "",
  "See https://example.com/snippet-only for context.",
  "",
  "## Sources",
  "- [Sakura forecast](https://www.jnto.go.jp/sakura)",
  "- [Snippet](https://example.com/snippet-only)",
  "- [Cells](https://batterydesign.net/cells)",
  "- [From memory](https://unknown.org/page)",
  "",
  "## Notes",
  "- [Not a source](https://example.com/snippet-only)",
].join("\n");

describe("SourceLedger", () => {
  it("normalizes www, trailing slashes, hashes and utm params", () => {
    expect(normalizeSourceUrl("https://www.Example.com/a/?utm_source=x#top")).toBe("example.com/a");
  });

  it("never downgrades a read page to failed", () => {
    const ledger = new SourceLedger();
    ledger.recordRead("https://a.com/x");
    ledger.recordFailure("https://a.com/x", "timeout", true);
    expect(ledger.get("https://a.com/x")?.status).toBe("read");
    expect(ledger.unread()).toEqual([]);
  });

  it("reports unread pages and whether they're still cited", () => {
    const ledger = ledgerFixture();
    expect(ledger.unread("nothing here")).toEqual([
      expect.objectContaining({ site: "batterydesign.net", cited: false, retryable: false }),
    ]);
    expect(ledger.unread("see https://batterydesign.net/cells.")[0].cited).toBe(true);
  });
});

describe("annotateSources", () => {
  it("labels only the Sources section with site, provider date and read status", () => {
    const { content, annotated } = annotateSources(DOC, ledgerFixture());
    const lines = content.split("\n");
    expect(annotated).toBe(4);
    expect(lines[5]).toBe("- [Sakura forecast](https://www.jnto.go.jp/sakura) — _jnto.go.jp · 4 Mar 2026 · read_");
    expect(lines[6]).toBe("- [Snippet](https://example.com/snippet-only) — _example.com · search result only_");
    expect(lines[7]).toBe("- [Cells](https://batterydesign.net/cells) — _batterydesign.net · couldn't be opened_");
    expect(lines[8]).toBe("- [From memory](https://unknown.org/page) — _unknown.org · not checked_");
    expect(lines[11]).toBe("- [Not a source](https://example.com/snippet-only)");
    expect(lines[2]).toBe("See https://example.com/snippet-only for context.");
  });

  it("is idempotent", () => {
    const once = annotateSources(DOC, ledgerFixture()).content;
    const twice = annotateSources(once, ledgerFixture());
    expect(twice.content).toBe(once);
    expect(twice.annotated).toBe(0);
  });

  it("keeps earlier runs' labels on update instead of relabelling them 'not checked'", () => {
    const stored = annotateSources(DOC, ledgerFixture()).content;
    // A later run with an empty ledger, where the model resent the list without labels.
    const { content } = annotateSources(DOC, new SourceLedger(), stored);
    expect(content).toContain("(https://www.jnto.go.jp/sakura) — _jnto.go.jp · 4 Mar 2026 · read_");
    expect(content).toContain("(https://unknown.org/page) — _unknown.org · not checked_");
  });

  it("lets a fresh read in this run replace an older label", () => {
    const stored = annotateSources(DOC, ledgerFixture()).content;
    const ledger = new SourceLedger();
    ledger.recordRead("https://batterydesign.net/cells");
    const { content } = annotateSources(stored, ledger, stored);
    expect(content).toContain("(https://batterydesign.net/cells) — _batterydesign.net · read_");
  });

  it("leaves documents alone when there is no ledger and nothing stored", () => {
    expect(annotateSources(DOC, undefined)).toEqual({ content: DOC, annotated: 0 });
  });

  it("skips code fences", () => {
    const doc = "## Sources\n```\n- https://a.com/x\n```";
    expect(annotateSources(doc, new SourceLedger()).content).toBe(doc);
  });
});

describe("parseUnreadSources", () => {
  it("drops malformed entries", () => {
    expect(parseUnreadSources([{ url: "https://a.com", reason: "x" }, { nope: 1 }, "bad"])).toEqual([
      { url: "https://a.com", site: "a.com", reason: "x", retryable: false, cited: false },
    ]);
    expect(parseUnreadSources([])).toBeUndefined();
    expect(parseUnreadSources(null)).toBeUndefined();
  });
});
