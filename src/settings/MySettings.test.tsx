import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { resetSettingsSyncForTests } from "../site/siteSettings";
import { MeSection, PreferencesSection } from "./MySettings";

describe("Me and Preferences", () => {
  beforeEach(() => { localStorage.clear(); resetSettingsSyncForTests(); });

  it("keeps a teacher code that is not valid on screen with a specific error, and saves a valid one with Undo", () => {
    render(<MeSection />);
    const box = screen.getByLabelText("Teacher code") as HTMLInputElement;
    fireEvent.change(box, { target: { value: "T1" } });
    fireEvent.blur(box);
    expect(screen.getByText(/two to four letters, with no numbers/)).toBeTruthy();
    expect(box.value).toBe("T1");
    expect(localStorage.getItem("mathsdock.teacherCode")).toBeNull();
    fireEvent.change(box, { target: { value: "tb" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(localStorage.getItem("mathsdock.teacherCode")).toBe("TB");
    fireEvent.click(screen.getByRole("button", { name: /Undo teacher code/ }));
    expect(localStorage.getItem("mathsdock.teacherCode")).toBeNull();
  });

  it("changes the library year and the tool view, each with Undo", () => {
    render(<PreferencesSection />);
    fireEvent.change(screen.getByLabelText("Open on"), { target: { value: "10" } });
    expect(localStorage.getItem("mathsdock.libraryYear")).toBe("10");
    fireEvent.click(screen.getByRole("button", { name: "Topics" }));
    expect(JSON.parse(localStorage.getItem("mathsdock.toolsView")!)).toBe("topics");
    expect(screen.getByRole("button", { name: "Topics" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Undo tool view/ }));
    expect(localStorage.getItem("mathsdock.toolsView")).toBeNull();
    expect(screen.getByRole("button", { name: "Pictures" }).getAttribute("aria-pressed")).toBe("true");
  });
});
