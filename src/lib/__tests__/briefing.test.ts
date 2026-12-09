import { describe, expect, it } from "vitest";
import { dayBoundsInZone, senderName } from "@/lib/briefing";

describe("dayBoundsInZone", () => {
  it("finds local midnight to midnight in the user's zone", () => {
    // 01:30 UTC on 9 Dec is 09:30 on 9 Dec in Singapore (UTC+8).
    const { start, end } = dayBoundsInZone(new Date("2026-12-09T01:30:00Z"), "Asia/Singapore");
    expect(start.toISOString()).toBe("2026-12-08T16:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-09T16:00:00.000Z");
  });

  it("handles zones behind UTC and falls back to UTC for bad zones", () => {
    const ny = dayBoundsInZone(new Date("2026-12-09T03:00:00Z"), "America/New_York");
    expect(ny.start.toISOString()).toBe("2026-12-08T05:00:00.000Z");
    const bad = dayBoundsInZone(new Date("2026-12-09T03:00:00Z"), "Not/AZone");
    expect(bad.timeZone).toBe("UTC");
    expect(bad.start.toISOString()).toBe("2026-12-09T00:00:00.000Z");
  });

  it("returns the canonical zone name for loosely stored zones", () => {
    const sg = dayBoundsInZone(new Date("2026-12-09T01:30:00Z"), "SINGAPORE");
    expect(sg.timeZone).toBe("Asia/Singapore");
    expect(sg.start.toISOString()).toBe("2026-12-08T16:00:00.000Z");
  });
});

describe("senderName", () => {
  it("keeps the display name and falls back to the address", () => {
    expect(senderName('"Jane Doe" <jane@example.com>')).toBe("Jane Doe");
    expect(senderName("Sam <sam@example.com>")).toBe("Sam");
    expect(senderName("ops@example.com")).toBe("ops@example.com");
  });
});
