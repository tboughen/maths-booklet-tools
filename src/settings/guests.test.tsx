import { describe, expect, it } from "vitest";
import { sectionsFor } from "./sections";
import { accessWords, dayName } from "./guests";
import { hubsFor, staffOnlySections } from "../site/registry";

describe("guest access on the site", () => {
  it("shows Guests to the site admins only, and never My classes to a guest", () => {
    expect(sectionsFor({ role: "staff", admin: true }).map((s) => s.id)).toEqual(["me", "preferences", "classes", "how-it-works", "guests"]);
    expect(sectionsFor({ role: "staff" }).map((s) => s.id)).toEqual(["me", "preferences", "classes", "how-it-works"]);
    expect(sectionsFor(undefined).map((s) => s.id)).not.toContain("guests");
    expect(sectionsFor({ role: "guest", admin: true }).map((s) => s.id)).toEqual(["me", "preferences", "how-it-works"]);
  });
  it("hides the question bank hub from guests", () => {
    expect(hubsFor(true).map((h) => h.id)).toEqual(["library", "booklet-tools", "live-tools"]);
    expect(hubsFor(false).map((h) => h.id)).toContain("question-bank");
    expect(staffOnlySections).toEqual(["question-bank", "paper-builder", "assessment-follow-up"]);
  });
  it("names days and the sign-in state in words", () => {
    expect(dayName("2027-01-08")).toBe("Fri 8 Jan 2027");
    expect(accessWords("not-set-up")).toMatch(/cannot sign in/);
    expect(accessWords("synced")).toMatch(/set up/);
  });
});
