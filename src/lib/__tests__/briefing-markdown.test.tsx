import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { briefingMarkdown } from "@/lib/briefing";

describe("briefingMarkdown", () => {
  it("never turns outside text (titles, senders, subjects) into links", () => {
    const markdown = briefingMarkdown({
      timezone: "UTC",
      google: "connected",
      events: [{ id: "e", title: "Call www.evil.example now", start: "2026-12-09T15:00:00Z", allDay: false, link: null }],
      emails: [{ id: "m", from: "Eve <eve@evil.example>", subject: "[Click](https://evil.example) or https://evil.example/x and bob@evil.example" }],
      approvals: 1,
      workflows: [],
    }, new Date("2026-12-09T09:00:00Z"), "en-US");
    const html = renderToStaticMarkup(<ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>);

    // The only link is Hada's own one to /approvals.
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="/approvals"');
    expect(html).toContain("<strong>3:00 PM</strong>");
  });
});
