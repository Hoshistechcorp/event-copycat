import { describe, it, expect } from "vitest";
import { canShowLocation } from "@/lib/locationReveal";

const base = { isDbEvent: true, isHost: false, reveal: "on_rsvp", hoursToEvent: 100 };

describe("location shown after RSVP", () => {
  it("requires a going RSVP", () => {
    expect(canShowLocation({ ...base, rsvpStatus: "going" })).toBe(true);
    expect(canShowLocation({ ...base, rsvpStatus: "maybe" })).toBe(false);
    expect(canShowLocation({ ...base, rsvpStatus: "not_going" })).toBe(false);
    expect(canShowLocation({ ...base, rsvpStatus: null })).toBe(false);
  });
  it("always shows it to the host", () => {
    expect(canShowLocation({ ...base, isHost: true, rsvpStatus: null })).toBe(true);
  });
});
