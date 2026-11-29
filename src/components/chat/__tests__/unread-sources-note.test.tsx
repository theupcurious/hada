import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { UnreadSourcesNote } from "@/components/chat/unread-sources-note";

const blocked = {
  url: "https://batterydesign.net/cells",
  site: "batterydesign.net",
  reason: "the site closed the connection (likely blocks automated access)",
  retryable: false,
  cited: false,
};
const slow = { url: "https://slow.example/x", site: "slow.example", reason: "the site took too long to respond", retryable: true, cited: true };

describe("UnreadSourcesNote", () => {
  it("states the failure plainly and offers no retry for a blocking site", () => {
    render(<UnreadSourcesNote sources={[blocked]} onRetry={vi.fn()} />);
    expect(screen.getByRole("note").textContent).toContain("1 page couldn't be read. Its content wasn't used.");
    expect(screen.getByRole("link", { name: "batterydesign.net" })).toHaveAttribute("href", blocked.url);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("retries only the pages that might work", () => {
    const onRetry = vi.fn();
    render(<UnreadSourcesNote sources={[blocked, slow]} onRetry={onRetry} />);
    expect(screen.getByRole("note").textContent).toContain("comes from the search result only");
    fireEvent.click(screen.getByRole("button", { name: /Try the 1 that might work/ }));
    expect(onRetry).toHaveBeenCalledWith(expect.stringContaining("https://slow.example/x"));
    expect(onRetry.mock.calls[0][0]).not.toContain("batterydesign");
  });
});
