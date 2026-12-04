import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { buildWorkLogSteps, WorkLog } from "@/components/chat/work-log";
import type { TraceEvent } from "@/lib/chat/types";

const trace = (callId: string, name: string, status: TraceEvent["status"], args: Record<string, unknown> = {}): TraceEvent => ({
  callId,
  name,
  status,
  args,
});

describe("buildWorkLogSteps", () => {
  it("groups consecutive calls to one tool and stays running until all finish", () => {
    const steps = buildWorkLogSteps([
      trace("1", "web_search", "done", { query: "chip earnings this week" }),
      trace("2", "web_fetch", "done"),
      trace("3", "web_fetch", "running"),
      trace("4", "web_fetch", "done"),
    ]);
    expect(steps.map((s) => [s.label, s.status])).toEqual([
      ["Searched the web", "done"],
      ["Reading 3 sources", "running"],
    ]);
    expect(steps[0].detail).toBe("chip earnings this week");
  });

  it("reports a partial read failure as done, with the count and reason", () => {
    const steps = buildWorkLogSteps([
      trace("1", "web_fetch", "done"),
      trace("2", "web_fetch", "done"),
      {
        ...trace("3", "web_fetch", "error"),
        result: JSON.stringify({ success: false, error: "the site blocked automated access (403)" }),
      },
    ]);
    expect(steps).toEqual([
      {
        id: "1",
        status: "done",
        partial: true,
        label: "Read 2 of 3 sources",
        detail: "1 couldn't be opened — the site blocked automated access (403)",
      },
    ]);
  });

  it("marks a group failed only when every call failed", () => {
    const steps = buildWorkLogSteps([
      trace("1", "web_fetch", "error"),
      trace("2", "web_fetch", "error"),
    ]);
    expect(steps[0]).toMatchObject({ status: "error", label: "Couldn't read 2 sources" });
  });

  it("folds sub-agent calls into their parent", () => {
    const steps = buildWorkLogSteps([
      trace("1", "delegate_task", "running"),
      { ...trace("2", "web_search", "done"), agentName: "researcher" },
    ]);
    expect(steps).toHaveLength(1);
  });
});

describe("WorkLog", () => {
  it("adds the current phase as a live last row once tools are done", () => {
    render(
      <WorkLog
        traces={[trace("1", "web_search", "done")]}
        pills={[{ id: "drafting", label: "Drafting response", tone: "working" }]}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveTextContent("Drafting response");
    expect(items[1]).toHaveTextContent("in progress");
  });
});
