import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ from: () => ({ select: () => ({ maybeSingle: () => Promise.resolve({ data: { settings: {} } }) }) }) }),
}));

import { AssistantAvatar } from "@/components/brand/assistant-avatar";
import { ASSISTANT_AVATAR_CHANGED_EVENT, normalizeAssistantAvatar } from "@/lib/assistant-avatar";

describe("normalizeAssistantAvatar", () => {
  it("keeps known avatars and falls back to the haetae (a retired crane included)", () => {
    expect(normalizeAssistantAvatar("rabbit")).toBe("rabbit");
    expect(normalizeAssistantAvatar("tiger")).toBe("tiger");
    expect(normalizeAssistantAvatar("crane")).toBe("haetae");
    expect(normalizeAssistantAvatar(undefined)).toBe("haetae");
  });
});

describe("AssistantAvatar", () => {
  it("shows the haetae by default and switches everywhere when the user picks another", async () => {
    const { container } = render(<><AssistantAvatar label="Hada" /><AssistantAvatar /></>);
    await act(async () => {});
    const svgs = () => [...container.querySelectorAll("svg")];
    // The haetae is the only one with a horn; the rabbit is the only one drawn with rects (its ears).
    expect(screen.getByRole("img", { name: "Hada" }).querySelector('path[d^="M14 1.6"]')).not.toBeNull();

    await act(async () => { window.dispatchEvent(new CustomEvent(ASSISTANT_AVATAR_CHANGED_EVENT, { detail: "rabbit" })); });
    expect(svgs().map((svg) => svg.querySelectorAll("rect").length)).toEqual([4, 4]);
  });
});
