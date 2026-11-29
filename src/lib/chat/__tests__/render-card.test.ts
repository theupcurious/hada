// @vitest-environment node
import { describe, expect, it } from "vitest";

import { extractCardsFromToolResults } from "@/lib/chat/card-extraction";
import { createRenderCardTool, normalizeSmartCardArgs } from "@/lib/chat/tools/render-card";

// Shape the model actually sent for "Compare QuantumScape's Osprey results with Toyota's solid-state timeline".
const ASPECT_ROWS = {
  type: "comparison",
  title: "QuantumScape Osprey vs Toyota Solid-State",
  verdict: "Neither has a customer car today.",
  items: [
    { aspect: "Fast charge", optionA: "10→80% in 5 minutes", optionB: "~10 minutes (10→80%) target" },
    { aspect: "Cold performance", optionA: "Operable below −20 °C", optionB: "" },
  ],
};

describe("render_card", () => {
  it("renders aspect rows as a side-by-side table, naming columns from an 'A vs B' title", async () => {
    const raw = await createRenderCardTool({} as never).execute(ASPECT_ROWS, {} as never);
    const result = JSON.parse(raw as string);
    expect(result.success).toBe(true);
    expect(result.card).toEqual({
      type: "data_table",
      data: {
        title: "QuantumScape Osprey vs Toyota Solid-State",
        headers: ["Aspect", "QuantumScape Osprey", "Toyota Solid-State"],
        rows: [
          ["Fast charge", "10→80% in 5 minutes", "~10 minutes (10→80%) target"],
          ["Cold performance", "Operable below −20 °C", "—"],
        ],
      },
    });
    // And it survives card extraction into message metadata.
    const cards = extractCardsFromToolResults([{ name: "render_card", result: raw as string }]);
    expect(cards[0]).toMatchObject({ type: "data_table", data: { rows: [expect.any(Array), ["Cold performance", "Operable below −20 °C", "—"]] } });
  });

  it("uses `options` and `values` when given", () => {
    const result = normalizeSmartCardArgs({
      type: "comparison",
      title: "Cells",
      options: ["Pouch", "Cylindrical"],
      items: [{ feature: "Cooling", values: ["Harder", 2170] }],
    });
    expect(result).toEqual({
      card: { type: "data_table", data: { title: "Cells", headers: ["Feature", "Pouch", "Cylindrical"], rows: [["Cooling", "Harder", "2170"]] } },
    });
  });

  it("falls back to humanized keys for column names", () => {
    const result = normalizeSmartCardArgs({ type: "comparison", title: "Two phones", items: [{ aspect: "Price", optionA: "$799", optionB: "$999" }] });
    expect(result).toMatchObject({ card: { data: { headers: ["Aspect", "Option A", "Option B"] } } });
  });

  it("still accepts per-option comparison items and a title nested in data", () => {
    const result = normalizeSmartCardArgs({
      type: "comparison",
      data: { title: "Laptops", items: [{ name: "Air", pros: ["Light"] }, { name: "Pro", cons: ["Heavy"] }] },
    });
    expect(result).toMatchObject({ card: { type: "comparison", data: { title: "Laptops", items: [{ name: "Air" }, { name: "Pro" }] } } });
  });

  it("explains exactly what is wrong", () => {
    expect(normalizeSmartCardArgs({ type: "comparison", items: [] })).toEqual({ error: "Every card needs a non-empty `title`." });
    expect(normalizeSmartCardArgs({ type: "table", title: "x" })).toMatchObject({ error: expect.stringContaining('Unsupported card type "table"') });
    expect(normalizeSmartCardArgs({ type: "comparison", title: "x", items: [{ name: "Only one" }] })).toMatchObject({
      error: expect.stringContaining("at least 2 items"),
    });
    expect(normalizeSmartCardArgs({ type: "steps", title: "x", steps: [] })).toMatchObject({ error: expect.stringContaining("`steps`") });
  });
});
