import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NeedsYou } from "@/components/app/needs-you";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const NEEDS_YOU = {
  todos: [
    { id: "t1", title: "Send Alex the intro", dueOn: "2000-01-01", projectId: null, completedAt: null, createdAt: "2026-12-01T00:00:00Z" },
    { id: "t2", title: "Renew passport", dueOn: null, projectId: null, completedAt: null, createdAt: "2026-12-02T00:00:00Z" },
  ],
  failedWorkflows: [{ runId: "r1", title: "Morning news digest", status: "timeout" }],
};

/** A fake server that remembers which to-dos were ticked off. */
function stubFetch() {
  const done = new Set<string>();
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/needs-you") {
      return new Response(JSON.stringify({ ...NEEDS_YOU, todos: NEEDS_YOU.todos.filter((todo) => !done.has(todo.id)) }), { status: 200 });
    }
    if (url.startsWith("/api/todos/") && init?.method === "PATCH") {
      const id = url.slice("/api/todos/".length);
      if (JSON.parse(String(init.body)).done) done.add(id); else done.delete(id);
      return new Response(JSON.stringify({}), { status: 200 });
    }
    if (url === "/api/todos" && init?.method === "POST") {
      const body = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ todo: { id: "t3", title: body.title, dueOn: null, projectId: body.projectId, completedAt: null, createdAt: "2026-12-09T00:00:00Z" } }), { status: 201 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("NeedsYou", () => {
  it("lists approvals, failed workflows, running tasks and to-dos", async () => {
    stubFetch();
    render(<NeedsYou locale="en" pendingApprovals={2} activeSpaceId={null}
      running={[{ id: "a", label: "Researching flights", source: "web", startedAt: "", href: "/chat" }]} />);

    expect(screen.getByRole("link", { name: "2 approvals waiting" })).toHaveAttribute("href", "/approvals");
    expect(screen.getByRole("link", { name: "Researching flights" })).toHaveAttribute("href", "/chat");
    expect(await screen.findByText("Send Alex the intro")).toBeInTheDocument();
    expect(screen.getByText("Overdue")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Morning news digest/ })).toHaveAttribute("href", "/workflows");
    expect(screen.getByText("Timed out")).toBeInTheDocument();
  });

  it("ticks a to-do off, then drops it from the list", async () => {
    const fetchMock = stubFetch();
    render(<NeedsYou locale="en" pendingApprovals={0} running={[]} activeSpaceId={null} />);
    await screen.findByText("Renew passport");

    vi.useFakeTimers();
    await act(async () => { fireEvent.click(screen.getByRole("checkbox", { name: "Mark done: Renew passport" })); });
    expect(fetchMock).toHaveBeenCalledWith("/api/todos/t2", expect.objectContaining({ method: "PATCH", body: JSON.stringify({ done: true }) }));
    expect(screen.getByRole("checkbox", { name: "Mark not done: Renew passport" })).toHaveAttribute("aria-checked", "true");

    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(screen.queryByText("Renew passport")).not.toBeInTheDocument();
  });

  it("keeps a second ticked to-do (and its undo) when the first one's removal reloads the list", async () => {
    stubFetch();
    render(<NeedsYou locale="en" pendingApprovals={0} running={[]} activeSpaceId={null} />);
    await screen.findByText("Renew passport");

    vi.useFakeTimers();
    await act(async () => { fireEvent.click(screen.getByRole("checkbox", { name: "Mark done: Renew passport" })); });
    await act(async () => { vi.advanceTimersByTime(1000); });
    await act(async () => { fireEvent.click(screen.getByRole("checkbox", { name: "Mark done: Send Alex the intro" })); });
    await act(async () => { vi.advanceTimersByTime(600); });

    expect(screen.queryByText("Renew passport")).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Mark not done: Send Alex the intro" })).toBeInTheDocument();
  });

  it("puts the text back when a to-do can't be saved", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url === "/api/todos"
      ? new Response(JSON.stringify({ error: "nope" }), { status: 500 })
      : new Response(JSON.stringify({ todos: [], failedWorkflows: [] }), { status: 200 }))));
    render(<NeedsYou locale="en" pendingApprovals={0} running={[]} activeSpaceId={null} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a to-do" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Add a to-do" }), { target: { value: "Book flights" } });
    fireEvent.submit(screen.getByRole("textbox", { name: "Add a to-do" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Add a to-do" })).toHaveValue("Book flights"));
  });

  it("adds a to-do to the current Space", async () => {
    const fetchMock = stubFetch();
    render(<NeedsYou locale="en" pendingApprovals={0} running={[]} activeSpaceId="space-1" />);
    await screen.findByText("Renew passport");

    fireEvent.click(screen.getByRole("button", { name: "Add a to-do" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Add a to-do" }), { target: { value: "Book flights" } });
    fireEvent.submit(screen.getByRole("textbox", { name: "Add a to-do" }));

    await waitFor(() => expect(screen.getByText("Book flights")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith("/api/todos", expect.objectContaining({ method: "POST", body: JSON.stringify({ title: "Book flights", projectId: "space-1" }) }));
  });
});
