import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppHeader } from "@/components/app/app-header";
vi.mock("next/navigation", () => ({ usePathname: () => "/docs", useSearchParams: () => new URLSearchParams("project=writing"), useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/hooks/use-resolved-locale", () => ({ useResolvedLocale: () => "en" }));
vi.mock("@/components/theme/theme-toggle", () => ({ ThemeToggle: () => null }));

afterEach(() => vi.unstubAllGlobals());

describe("shared navigation", () => {
  it("preserves the Space on every destination and opens the drawer on small screens", () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({}), { status: 200 })));
    const spaces = [{ id: "writing", name: "Writing" }];
    render(<AppHeader space={{ id: "writing", name: "Writing" }} spaces={spaces} />);

    expect(screen.getAllByRole("link", { name: "Active space: Writing" })[0]).toHaveAttribute("href", "/chat?project=writing");
    const sidebar = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(sidebar).getByRole("link", { name: "Workflows" })).toHaveAttribute("href", "/workflows?project=writing");
    expect(within(sidebar).getByRole("link", { name: "Docs" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Writing" })).toHaveAttribute("aria-current", "page");

    const menu = screen.getByRole("button", { name: "Open navigation" });
    fireEvent.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("navigation", { name: "Main navigation" })).toHaveLength(2);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu).toHaveAttribute("aria-expanded", "false");
  });

  it("opens the page palette from the sidebar search button", () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ projects: [] }), { status: 200 })));
    render(<AppHeader />);
    fireEvent.click(screen.getAllByRole("button", { name: /Search or jump to/ })[0]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByText("Workflows")).toBeInTheDocument();
  });
});
