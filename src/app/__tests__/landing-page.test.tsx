import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { takePendingTask } from "@/lib/pending-task";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, prefetch: vi.fn() }) }));
vi.mock("@/lib/hooks/use-resolved-locale", () => ({ useResolvedLocale: () => "en" }));

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() { return items.size; },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (key) => { items.delete(key); },
    setItem: (key, value) => { items.set(key, String(value)); },
  };
}

beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
afterEach(() => {
  push.mockReset();
  vi.unstubAllGlobals();
});

describe("landing page", () => {
  it("fills the task box from a starter and keeps the task through signup", () => {
    render(<Home />);
    fireEvent.click(screen.getByRole("button", { name: "Plan my week" }));
    const box = screen.getByLabelText("Your task", { selector: "textarea" });
    expect(box).toHaveValue("Look at my calendar and plan focus time around my meetings this week.");

    fireEvent.click(screen.getAllByRole("button", { name: /Start task/ })[0]);
    expect(push).toHaveBeenCalledWith("/auth/signup");
    expect(screen.getAllByRole("button", { name: /Starting/ })[0]).toBeDisabled();
    expect(takePendingTask()?.text).toBe("Look at my calendar and plan focus time around my meetings this week.");
  });

  it("does not leave the page when the box is empty", () => {
    render(<Home />);
    fireEvent.click(screen.getAllByRole("button", { name: /Start task/ })[0]);
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("Type a task first");
  });

  it("opens a sample result and explains the Space chip", () => {
    render(<Home />);
    fireEvent.click(screen.getAllByRole("button", { name: "See the result" })[0]);
    expect(screen.getByRole("heading", { name: "EU AI rules: quarterly briefing", hidden: true })).toBeInTheDocument();

    const chip = screen.getByRole("button", { name: "General" });
    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/New tasks start in General/)).toBeInTheDocument();
  });

  it("filters the examples", () => {
    render(<Home />);
    expect(screen.getAllByRole("article")).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Inbox & calendar" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });
});
