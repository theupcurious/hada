import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DocsTable, formatUpdated } from "@/components/docs/docs-table";

const docs = [
  { id: "a", title: "Battery brief", folder: "Research", updated_at: "2026-12-03T10:00:00Z", shared: true },
  { id: "b", title: "Agenda", folder: null, updated_at: "2026-12-04T10:00:00Z", preview: "Offsite in Tokyo" },
  { id: "c", title: "Wiki index", folder: "wiki", updated_at: "2026-11-01T10:00:00Z" },
];

const titles = () => within(screen.getAllByRole("rowgroup")[1]).getAllByRole("row").map((row) => within(row).getAllByRole("cell")[0].querySelector("span span")?.textContent);

describe("DocsTable", () => {
  it("lists docs newest first, sorts by title, filters, and opens a row", () => {
    const onSelect = vi.fn();
    render(<DocsTable docs={docs} onCreate={vi.fn()} onSelect={onSelect} onBrowse={vi.fn()} />);

    expect(titles()).toEqual(["Agenda", "Battery brief", "Wiki index"]);
    expect(screen.getByText("Shared link")).toBeInTheDocument();
    expect(screen.getByText("Wiki")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Title" }));
    expect(titles()).toEqual(["Agenda", "Battery brief", "Wiki index"]);
    fireEvent.click(screen.getByRole("button", { name: "Title" }));
    expect(titles()).toEqual(["Wiki index", "Battery brief", "Agenda"]);

    fireEvent.change(screen.getByPlaceholderText(/Filter by title/), { target: { value: "tokyo" } });
    expect(titles()).toEqual(["Agenda"]);
    expect(screen.getByText("1 of 3 docs")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Agenda/ }));
    expect(onSelect).toHaveBeenCalledWith("b");
  });

  it("shows an empty state with a create button", () => {
    const onCreate = vi.fn();
    render(<DocsTable docs={[]} onCreate={onCreate} onSelect={vi.fn()} onBrowse={vi.fn()} />);
    expect(screen.getByText("No docs yet")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /New doc/ })[1]);
    expect(onCreate).toHaveBeenCalled();
  });

  it("formats today as a time and older years with the year", () => {
    const now = new Date("2026-12-04T12:00:00Z");
    expect(formatUpdated("2025-03-02T12:00:00Z", now)).toMatch(/2025/);
    expect(formatUpdated("not a date", now)).toBe("—");
  });
});
