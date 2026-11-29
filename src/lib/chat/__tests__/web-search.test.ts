import { describe, expect, it } from "vitest";
import { buildSearchContext, describePastDates, isFreshnessSensitiveQuery } from "@/lib/chat/tools/web-search";

describe("web-search freshness", () => {
  it("treats market and macro queries as freshness-sensitive", () => {
    expect(isFreshnessSensitiveQuery("where is the us market going?")).toBe(true);
    expect(isFreshnessSensitiveQuery("how should one position for the market with pce today and cpi tomorrow")).toBe(true);
    expect(isFreshnessSensitiveQuery("latest BTC price and Fed reaction function")).toBe(true);
  });

  it("biases freshness-sensitive queries toward the current date", () => {
    const context = buildSearchContext(
      "how should one position for the market with pce today and cpi tomorrow",
      new Date("2026-04-09T03:00:00.000Z"),
    );

    expect(context.freshnessSensitive).toBe(true);
    expect(context.effectiveQuery).toContain("April 9, 2026");
    expect(context.effectiveQuery).toContain("latest");
  });

  it("does not duplicate the date when the query already has one", () => {
    const context = buildSearchContext(
      "cpi april 9 2026 latest release",
      new Date("2026-04-09T03:00:00.000Z"),
    );

    expect(context.effectiveQuery).toBe("cpi april 9 2026 latest release");
  });

  it("uses the user's timezone when adding the current date", () => {
    const context = buildSearchContext(
      "where is the us market going?",
      new Date("2026-06-16T18:00:00.000Z"),
      "Asia/Singapore",
    );

    expect(context.effectiveQuery).toContain("June 17, 2026");
  });

  it("leaves evergreen queries unchanged", () => {
    const context = buildSearchContext("what is a discounted cash flow model", new Date("2026-04-09T03:00:00.000Z"));

    expect(context.freshnessSensitive).toBe(false);
    expect(context.effectiveQuery).toBe("what is a discounted cash flow model");
  });

  it("does not treat generic directional language as freshness-sensitive", () => {
    const context = buildSearchContext("what are the main risks in a discounted cash flow model", new Date("2026-04-09T03:00:00.000Z"));

    expect(context.freshnessSensitive).toBe(false);
  });
});

describe("web-search past-date note", () => {
  const now = new Date("2026-11-29T07:28:00.000Z");

  it("flags a month that has already passed and names the next occurrence", () => {
    expect(describePastDates("Kyoto cherry blossom forecast April 2026", now, "Asia/Singapore")).toBe(
      'Today is November 29, 2026. "April 2026" is in the past. That\'s fine as reference data, but if the user is planning ahead, label these results as past and give dates for the next occurrence (April 2027).',
    );
  });

  it("says nothing for current or future months", () => {
    expect(describePastDates("Kyoto April 2027", now)).toBeNull();
    expect(describePastDates("events November 2026", now)).toBeNull();
    expect(describePastDates("Kyoto in April", now)).toBeNull();
  });

  it("uses the user's timezone at a month boundary", () => {
    // 30 Nov 20:00 UTC is already 1 Dec in Singapore.
    const boundary = new Date("2026-11-30T20:00:00.000Z");
    expect(describePastDates("deals Nov 2026", boundary, "Asia/Singapore")).toContain("is in the past");
    expect(describePastDates("deals Nov 2026", boundary, "UTC")).toBeNull();
  });
});
