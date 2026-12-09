import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ from: () => ({ select: () => ({ maybeSingle: () => Promise.resolve({ data: { settings: {} } }) }) }) }),
}));

import { AssistantAvatar } from "@/components/brand/assistant-avatar";
import { ASSISTANT_AVATAR_CHANGED_EVENT, normalizeAssistantAvatar } from "@/lib/assistant-avatar";

describe("normalizeAssistantAvatar", () => {
  it("keeps known avatars and falls back to the tiger", () => {
    expect(normalizeAssistantAvatar("crane")).toBe("crane");
    expect(normalizeAssistantAvatar("haetae")).toBe("haetae");
    expect(normalizeAssistantAvatar("dragon")).toBe("tiger");
    expect(normalizeAssistantAvatar(undefined)).toBe("tiger");
  });
});

describe("AssistantAvatar", () => {
  it("shows the tiger by default and switches everywhere when the user picks another", async () => {
    const { container } = render(<><AssistantAvatar label="Hada" /><AssistantAvatar /></>);
    await act(async () => {});
    expect(screen.getByRole("img", { name: "Hada" })).toHaveAttribute("viewBox", "0 0 28 28");

    await act(async () => { window.dispatchEvent(new CustomEvent(ASSISTANT_AVATAR_CHANGED_EVENT, { detail: "crane" })); });
    const svgs = container.querySelectorAll("svg");
    expect([...svgs].map((svg) => svg.getAttribute("viewBox"))).toEqual(["7.5 2.5 20 20", "7.5 2.5 20 20"]);
  });
});
