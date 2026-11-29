import type { AgentTool } from "@/lib/chat/agent-loop";

import type { ToolManifest } from "@/lib/chat/tools/tool-registry";
import type { ToolContext } from "@/lib/chat/tools/types";
import { assertPublicUrl, fetchPublicUrl, UnsafeUrlError } from "@/lib/net/safe-url";

const MAX_FETCH_CHARS = 24_000;
const FETCH_TIMEOUT_MS = 12_000;

export const webFetchManifest: ToolManifest = {
  name: "web_fetch",
  displayName: "Web Fetch",
  description: "Fetch and extract readable content from a public URL.",
  category: "web",
  riskLevel: "low",
  parameters: {
    type: "object",
    properties: {
      url: {
        type: "string",
        description: "Public HTTP(S) URL to fetch.",
      },
    },
    required: ["url"],
  },
};

export function createWebFetchTool(context?: Pick<ToolContext, "sources">): AgentTool {
  return {
    name: webFetchManifest.name,
    description: webFetchManifest.description,
    parameters: webFetchManifest.parameters,
    async execute(args, options) {
      const rawUrl = String(args.url || "").trim();
      if (!rawUrl) {
        return JSON.stringify({ success: false, error: "url is required" });
      }

      let url: URL;
      try {
        url = await assertPublicUrl(rawUrl);
      } catch (error) {
        return JSON.stringify({
          success: false,
          error: error instanceof UnsafeUrlError ? error.message : "invalid URL",
        });
      }

      try {
        const signals = [AbortSignal.timeout(FETCH_TIMEOUT_MS)];
        if (options?.signal) signals.push(options.signal);
        const signal = AbortSignal.any(signals);

        // Redirects are re-validated per hop so a public URL can't bounce to an
        // internal address. Some CDNs/WAFs reset the connection when a non-browser
        // client presents a browser User-Agent (TLS fingerprint mismatch), so a
        // transport-level failure gets one retry with a plain agent string.
        let response: Response;
        try {
          response = await fetchPublicUrl(url.toString(), { signal, headers: BROWSER_HEADERS });
        } catch (error) {
          if (error instanceof UnsafeUrlError || isAbortError(error)) throw error;
          response = await fetchPublicUrl(url.toString(), { signal, headers: PLAIN_HEADERS });
        }

        if (!response.ok) {
          const reason = describeHttpFailure(response.status);
          context?.sources?.recordFailure(url.toString(), reason, response.status === 429 || response.status >= 500);
          return JSON.stringify({
            success: false,
            url: url.toString(),
            error: reason,
          });
        }

        const contentType = response.headers.get("content-type") || "";
        const body = await response.text();
        const extracted = contentType.includes("text/html")
          ? htmlToText(body)
          : body;

        context?.sources?.recordRead(url.toString());
        return JSON.stringify({
          success: true,
          url: url.toString(),
          content: extracted.slice(0, MAX_FETCH_CHARS),
          truncated: extracted.length > MAX_FETCH_CHARS,
        });
      } catch (error) {
        if (error instanceof UnsafeUrlError) {
          return JSON.stringify({ success: false, url: url.toString(), error: error.message });
        }
        if (isAbortError(error)) {
          // Re-throw only if the agent itself was cancelled, not a local timeout.
          if (options?.signal?.aborted) throw error;
          const reason = "the site took too long to respond";
          context?.sources?.recordFailure(url.toString(), reason, true);
          return JSON.stringify({ success: false, url: url.toString(), error: reason });
        }
        const reason = describeTransportFailure(error);
        context?.sources?.recordFailure(url.toString(), reason, reason === "the site could not be reached");
        return JSON.stringify({
          success: false,
          url: url.toString(),
          error: reason,
        });
      }
    },
  };
}

const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br",
  "Cache-Control": "no-cache",
  "Upgrade-Insecure-Requests": "1",
};

const PLAIN_HEADERS: Record<string, string> = {
  "User-Agent": "HadaBot/1.0",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

/** A short, human-readable reason — this text surfaces in the work log and Activity. */
export function describeHttpFailure(status: number): string {
  if (status === 401 || status === 403) return `the site blocked automated access (${status})`;
  if (status === 404 || status === 410) return `page not found (${status})`;
  if (status === 429) return "the site is rate-limiting requests (429)";
  if (status >= 500) return `the site returned a server error (${status})`;
  return `the site returned HTTP ${status}`;
}

export function describeTransportFailure(error: unknown): string {
  const cause = error instanceof Error ? (error as Error & { cause?: { code?: unknown } }).cause : undefined;
  const code = typeof cause?.code === "string" ? cause.code : "";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "the site's address could not be found";
  if (code === "ECONNREFUSED") return "the site refused the connection";
  if (code === "ECONNRESET" || code.startsWith("ERR_HTTP2") || code === "UND_ERR_SOCKET") {
    return "the site closed the connection (likely blocks automated access)";
  }
  if (code.startsWith("ERR_TLS") || code.includes("CERT")) return "the site's security certificate could not be verified";
  return "the site could not be reached";
}

function htmlToText(html: string): string {
  // Strip boilerplate blocks before any tag processing
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    // Common non-content regions by tag+role/class heuristics
    .replace(/<(nav|header|footer|aside|banner|form)[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]*(role=["'](navigation|banner|contentinfo|complementary)["'])[^>]*>[\s\S]*?<\/[^>]+>/gi, "");

  // Try to extract a semantic content region
  const contentPatterns = [
    /<article[^>]*>([\s\S]*?)<\/article>/i,
    /<main[^>]*>([\s\S]*?)<\/main>/i,
    /<div[^>]*\b(?:class|id)=["'][^"']*\b(?:article|post|content|story|body|entry|text|prose)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
    /<section[^>]*\b(?:class|id)=["'][^"']*\b(?:article|post|content|story|body)[^"']*["'][^>]*>([\s\S]*?)<\/section>/i,
  ];

  let source = stripped;
  for (const pattern of contentPatterns) {
    const match = stripped.match(pattern);
    if (match && match[1] && match[1].length > 500) {
      source = match[1];
      break;
    }
  }

  return source
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function isAbortError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === "AbortError" || error.name === "TimeoutError";
}
