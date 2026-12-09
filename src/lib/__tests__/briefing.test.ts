import { describe, expect, it } from "vitest";
import { briefingHasContent, briefingHeadline, briefingSuggestions, dayBoundsInZone, localDate, localHour, senderName, type Briefing } from "@/lib/briefing";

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

function makeBriefing(overrides: Partial<Briefing> = {}): Briefing {
  return { timezone: "Asia/Singapore", google: "connected", events: [], emails: [], approvals: 0, workflows: [], todos: [], ...overrides };
}

// 09:00 in Singapore.
const NOW = new Date("2026-12-09T01:00:00Z");

describe("briefingHeadline", () => {
  it("leads with the next meeting, skipping ones already over", () => {
    const briefing = makeBriefing({
      events: [
        { id: "a", title: "Standup", start: "2026-12-09T00:00:00Z", allDay: false, link: null },
        { id: "b", title: "Design review", start: "2026-12-09T05:00:00Z", allDay: false, link: null },
      ],
      emails: [{ id: "m", from: "Jane", subject: "Hi" }],
      approvals: 2,
    });
    expect(briefingHeadline(briefing, NOW, "en-US")).toBe("Your next meeting is Design review at 1:00 PM. 1 unread email and 2 approvals are waiting.");
  });

  it("falls back to all-day events, then an empty calendar", () => {
    const allDay = makeBriefing({ events: [{ id: "h", title: "Public holiday", start: null, allDay: true, link: null }] });
    expect(briefingHeadline(allDay, NOW)).toBe("Today: Public holiday.");
    expect(briefingHeadline(makeBriefing(), NOW)).toBe("Nothing else on your calendar today.");
  });

  it("says 5+ when the inbox query hit its limit, and is null with nothing to report", () => {
    const emails = Array.from({ length: 5 }, (_, i) => ({ id: String(i), from: "x", subject: "y" }));
    expect(briefingHeadline(makeBriefing({ events: null, emails }), NOW)).toBe("5+ unread emails are waiting.");
    const empty = makeBriefing({ google: "not_connected", events: null, emails: null });
    expect(briefingHeadline(empty, NOW)).toBeNull();
    expect(briefingHasContent(empty)).toBe(false);
  });
});

describe("briefingHeadline with to-dos", () => {
  it("counts only to-dos due today or overdue in the user's zone", () => {
    // NOW is 9 Dec in Singapore (still 8 Dec in parts of the US).
    const briefing = makeBriefing({
      events: null,
      emails: null,
      todos: [
        { id: "1", title: "Renew passport", dueOn: "2026-12-08" },
        { id: "2", title: "Send Alex the intro", dueOn: "2026-12-09" },
        { id: "3", title: "Book flights", dueOn: "2026-12-10" },
        { id: "4", title: "Read the board deck", dueOn: null },
      ],
    });
    expect(briefingHeadline(briefing, NOW, "en-US")).toBe("2 to-dos are due.");
    expect(briefingHasContent(makeBriefing({ events: null, emails: null, todos: [{ id: "4", title: "x", dueOn: null }] }))).toBe(true);
    expect(briefingHeadline(makeBriefing({ events: null, emails: null, todos: [{ id: "4", title: "x", dueOn: null }] }), NOW)).toBeNull();
  });
});

describe("briefingSuggestions", () => {
  it("offers prep and triage only when there's something to act on", () => {
    expect(briefingSuggestions(makeBriefing(), NOW)).toEqual([]);
    const busy = makeBriefing({
      events: [{ id: "b", title: "Review", start: "2026-12-09T05:00:00Z", allDay: false, link: null }],
      emails: [{ id: "m", from: "Jane", subject: "Hi" }],
    });
    expect(briefingSuggestions(busy, NOW)).toEqual(["Prepare me for today's meetings", "Triage my unread email and draft replies"]);
  });
});

describe("localHour", () => {
  it("reads the hour in the user's zone", () => {
    expect(localHour(NOW, "Asia/Singapore")).toBe(9);
    expect(localHour(NOW, "UTC")).toBe(1);
  });
});

describe("localDate", () => {
  it("uses the user's calendar date, not UTC's", () => {
    // 20:00 UTC on 8 Dec is already 9 Dec in Singapore.
    expect(localDate(new Date("2026-12-08T20:00:00Z"), "SINGAPORE")).toBe("2026-12-09");
    expect(localDate(new Date("2026-12-08T20:00:00Z"), "UTC")).toBe("2026-12-08");
  });
});
