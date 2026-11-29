// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchPublicUrl = vi.fn();

vi.mock("@/lib/net/safe-url", async () => {
  const actual = await vi.importActual<typeof import("@/lib/net/safe-url")>("@/lib/net/safe-url");
  return {
    ...actual,
    assertPublicUrl: async (raw: string) => new URL(raw),
    fetchPublicUrl: (...args: unknown[]) => fetchPublicUrl(...args),
  };
});

import { createWebFetchTool, describeHttpFailure, describeTransportFailure } from "@/lib/chat/tools/web-fetch";

function transportError(code: string): Error {
  return Object.assign(new TypeError("fetch failed"), { cause: { code } });
}

async function run(url: string) {
  const raw = await createWebFetchTool().execute({ url }, {} as never);
  return JSON.parse(raw as string) as { success: boolean; error?: string; content?: string };
}

describe("web_fetch", () => {
  beforeEach(() => fetchPublicUrl.mockReset());

  it("retries with a plain agent when the browser-like request is reset", async () => {
    fetchPublicUrl
      .mockRejectedValueOnce(transportError("ERR_HTTP2_STREAM_ERROR"))
      .mockResolvedValueOnce(new Response("<main>hello</main>", { headers: { "content-type": "text/plain" } }));

    const result = await run("https://example.com/a");

    expect(result.success).toBe(true);
    expect(fetchPublicUrl).toHaveBeenCalledTimes(2);
    const retryHeaders = (fetchPublicUrl.mock.calls[1][1] as { headers: Record<string, string> }).headers;
    expect(retryHeaders["User-Agent"]).toMatch(/^HadaBot/);
  });

  it("explains a failure in plain words instead of 'fetch failed'", async () => {
    fetchPublicUrl
      .mockRejectedValueOnce(transportError("ECONNRESET"))
      .mockRejectedValueOnce(transportError("ECONNRESET"));
    const result = await run("https://example.com/a");
    expect(result).toMatchObject({ success: false, error: "the site closed the connection (likely blocks automated access)" });
    expect(fetchPublicUrl).toHaveBeenCalledTimes(2);
  });

  it("names blocked and missing pages", () => {
    expect(describeHttpFailure(403)).toBe("the site blocked automated access (403)");
    expect(describeHttpFailure(404)).toBe("page not found (404)");
    expect(describeTransportFailure(transportError("ENOTFOUND"))).toBe("the site's address could not be found");
  });
});

describe("web_fetch source ledger", () => {
  beforeEach(() => fetchPublicUrl.mockReset());

  it("records reads and failures, marking only transient failures retryable", async () => {
    const { SourceLedger } = await import("@/lib/chat/sources");
    const sources = new SourceLedger();
    const tool = createWebFetchTool({ sources });

    fetchPublicUrl.mockResolvedValueOnce(new Response("ok", { headers: { "content-type": "text/plain" } }));
    await tool.execute({ url: "https://a.com/read" }, {} as never);

    fetchPublicUrl.mockResolvedValueOnce(new Response("", { status: 403 }));
    await tool.execute({ url: "https://b.com/blocked" }, {} as never);

    fetchPublicUrl.mockResolvedValueOnce(new Response("", { status: 503 }));
    await tool.execute({ url: "https://c.com/down" }, {} as never);

    expect(sources.get("https://a.com/read")?.status).toBe("read");
    expect(sources.unread()).toEqual([
      expect.objectContaining({ site: "b.com", retryable: false, reason: "the site blocked automated access (403)" }),
      expect.objectContaining({ site: "c.com", retryable: true }),
    ]);
  });
});
