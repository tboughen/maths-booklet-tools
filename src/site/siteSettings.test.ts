import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readSettings, rememberSetting, resetSettingsSyncForTests, SETTINGS_DIRTY, SETTINGS_STAMP, syncSettings } from "./siteSettings";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("settings saved on the site", () => {
  beforeEach(() => { localStorage.clear(); resetSettingsSyncForTests(); });
  afterEach(() => vi.useRealTimers());

  it("reads the browser keys the pages already use", () => {
    localStorage.setItem("mathsdock.teacherCode", "tb");
    localStorage.setItem("mathsdock.libraryYear", "9");
    localStorage.setItem("mathsdock.toolsView", JSON.stringify("compact"));
    localStorage.setItem("mathsdock.favouriteTools", JSON.stringify(["graph"]));
    localStorage.setItem("mathsdock.houseStyle", JSON.stringify({ style: "large", lines: "bold", extra: 1 }));
    expect(readSettings()).toEqual({ teacherCode: "TB", libraryYear: 9, toolsView: "compact", favouriteTools: ["graph"], houseStyle: { style: "large", lines: "bold" } });
    localStorage.setItem("mathsdock.toolsView", JSON.stringify("grid"));
    expect(readSettings().toolsView).toBeUndefined();
    // A library course key (ELC Entry 1 is 101) is a sound library year too; 50 is not.
    localStorage.setItem("mathsdock.libraryYear", "101");
    expect(readSettings().libraryYear).toBe(101);
    localStorage.setItem("mathsdock.libraryYear", "50");
    expect(readSettings().libraryYear).toBeUndefined();
  });

  const site = (settings: unknown, saved: unknown[] = []) => vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "PUT") { saved.push(JSON.parse(String(init.body)).settings); return json({ ok: true, updated: "2026-12-05T09:00:00.000Z" }); }
    return json({ me: "Tim", email: "t@x", settings });
  });
  const asFetch = (f: unknown) => f as typeof fetch;

  it("saves a change in the browser at once and, once the site has answered, on the site a moment later", async () => {
    vi.useFakeTimers();
    const saved: Record<string, unknown>[] = [];
    const fetcher = site(null, saved);
    rememberSetting("libraryYear", 10, asFetch(fetcher));
    expect(localStorage.getItem("mathsdock.libraryYear")).toBe("10");
    expect(fetcher).not.toHaveBeenCalled();
    await syncSettings(asFetch(fetcher));
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ schema: 1, libraryYear: 10 });
    expect(localStorage.getItem(SETTINGS_STAMP)).toBe("2026-12-05T09:00:00.000Z");
    expect(localStorage.getItem(SETTINGS_DIRTY)).toBeNull();
    rememberSetting("toolsView", "compact", asFetch(fetcher));
    await vi.advanceTimersByTimeAsync(700);
    expect(saved.at(-1)).toMatchObject({ libraryYear: 10, toolsView: "compact" });
  });

  it("brings the site copy into this browser and tells listening pages", async () => {
    localStorage.setItem("mathsdock.teacherCode", "AB");
    localStorage.setItem(SETTINGS_STAMP, "2026-12-01T00:00:00.000Z");
    const heard: (string | null)[] = [];
    const listen = (e: StorageEvent) => heard.push(e.key);
    window.addEventListener("storage", listen);
    const fetcher = site({ schema: 1, updated: "2026-12-05T00:00:00.000Z", teacherCode: "TB", favouriteTools: ["venn"] });
    await syncSettings(asFetch(fetcher));
    window.removeEventListener("storage", listen);
    expect(readSettings()).toEqual({ teacherCode: "TB", favouriteTools: ["venn"] });
    expect(localStorage.getItem(SETTINGS_STAMP)).toBe("2026-12-05T00:00:00.000Z");
    expect(heard.sort()).toEqual(["mathsdock.favouriteTools", "mathsdock.teacherCode"]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("a tab left open keeps only what it changed: everything else comes from the site, whatever the clocks say", async () => {
    vi.useFakeTimers();
    localStorage.setItem(SETTINGS_STAMP, "2026-12-05T09:00:00.000Z");
    localStorage.setItem("mathsdock.teacherCode", "AB");
    const saved: Record<string, unknown>[] = [];
    await syncSettings(asFetch(site({ schema: 1, updated: "2026-12-05T09:00:00.000Z", teacherCode: "AB" }, saved)));
    // Another computer changed the code since; this tab, open all along, stars a tool.
    const later = site({ schema: 1, updated: "2026-12-05T10:00:00.000Z", teacherCode: "TB" }, saved);
    rememberSetting("favouriteTools", ["graph"], asFetch(later));
    await vi.advanceTimersByTimeAsync(700);
    expect(saved.at(-1)).toMatchObject({ teacherCode: "TB", favouriteTools: ["graph"] });
    expect(readSettings().teacherCode).toBe("TB");
  });

  it("the first time a computer meets the site it keeps what it had that the site lacks, and the site's copy wins elsewhere", async () => {
    localStorage.setItem("mathsdock.favouriteTools", JSON.stringify(["venn"]));
    localStorage.setItem("mathsdock.teacherCode", "AB");
    const saved: Record<string, unknown>[] = [];
    await syncSettings(asFetch(site({ schema: 1, updated: "2026-12-04T00:00:00.000Z", teacherCode: "TB", libraryYear: 9 }, saved)));
    expect(readSettings()).toEqual({ teacherCode: "TB", libraryYear: 9, favouriteTools: ["venn"] });
    expect(saved[0]).toMatchObject({ teacherCode: "TB", libraryYear: 9, favouriteTools: ["venn"] });
  });

  it("sends what the browser already had when the site has nothing yet", async () => {
    localStorage.setItem("mathsdock.teacherCode", "TB");
    const saved: Record<string, unknown>[] = [];
    const fetcher = site(null, saved);
    await syncSettings(asFetch(fetcher));
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(saved[0].teacherCode).toBe("TB");
  });

  it("when another computer saved in between, reads again and keeps both changes", async () => {
    localStorage.setItem(SETTINGS_STAMP, "2026-12-05T09:00:00.000Z");
    localStorage.setItem("mathsdock.teacherCode", "AB");
    localStorage.setItem(SETTINGS_DIRTY, JSON.stringify(["teacherCode"]));
    let copy: Record<string, unknown> = { schema: 1, updated: "2026-12-05T09:00:00.000Z", libraryYear: 8 };
    let version = "v1";
    const sent: { settings: Record<string, unknown>; version: string }[] = [];
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "PUT") return json({ settings: copy, version });
      const body = JSON.parse(String(init.body));
      sent.push(body);
      if (sent.length === 1) { copy = { ...copy, libraryYear: 10 }; version = "v2"; return json({ error: "changed" }, 409); }
      return json({ ok: true, updated: "2026-12-05T09:05:00.000Z", version: "v3" });
    });
    await syncSettings(asFetch(fetcher));
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[0].version).toBe("v1");
    expect(sent[1]).toMatchObject({ version: "v2", settings: { teacherCode: "AB", libraryYear: 10 } });
    await vi.waitFor(() => expect(localStorage.getItem(SETTINGS_DIRTY)).toBeNull());
    expect(readSettings().libraryYear).toBe(10);
  });

  it("never sends without the site, and keeps the change marked for next time", async () => {
    vi.useFakeTimers();
    const page = vi.fn(async () => new Response("<!doctype html>", { headers: { "Content-Type": "text/html" } }));
    await syncSettings(asFetch(page));
    rememberSetting("libraryYear", 8, asFetch(page));
    await vi.advanceTimersByTimeAsync(700);
    expect(page).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem(SETTINGS_DIRTY)!)).toEqual(["libraryYear"]);
  });

  it("stays quiet without the site, and with nothing to save", async () => {
    const page = vi.fn(async () => new Response("<!doctype html>", { headers: { "Content-Type": "text/html" } }));
    await syncSettings(page as unknown as typeof fetch);
    expect(page).toHaveBeenCalledTimes(1);
    const empty = vi.fn(async () => json({ settings: null }));
    resetSettingsSyncForTests();
    await syncSettings(empty as unknown as typeof fetch);
    expect(empty).toHaveBeenCalledTimes(1);
  });
});
