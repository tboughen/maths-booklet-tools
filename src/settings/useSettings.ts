import { useEffect, useState } from "react";
import { readSettings, useSettingsSync, type SiteSettings } from "../site/siteSettings";

/** The settings as this browser holds them, kept fresh when they change here or arrive from the site. */
export function useSettings(): [SiteSettings, () => void] {
  const [settings, setSettings] = useState(readSettings);
  const sync = useSettingsSync();
  useEffect(() => setSettings(readSettings()), [sync]);
  useEffect(() => {
    const changed = () => setSettings(readSettings());
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  return [settings, () => setSettings(readSettings())];
}

/** One step back for the last change on the page. */
export type Undo = { words: string; run: () => void };
