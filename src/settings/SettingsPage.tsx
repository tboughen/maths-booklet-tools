/**
 * Settings (Tim, 5 Dec 2026; docs/tools/SETTINGS-PAGE.md): each teacher's own settings, reached from Settings at the
 * right of the app bar, and How MathsDock works for everyone. The section is in the address (?section=), so a link can
 * open How it works directly.
 */
import { useEffect, useState } from "react";
import { PageHeading } from "../site/PageHeading";
import { HowItWorks } from "./HowItWorks";
import { readSettingsSection, settingsSections, type SettingsSection } from "./sections";
import "./settings.css";

export default function SettingsPage({ active }: { active: boolean }) {
  const [section, setSection] = useState<SettingsSection>(() => readSettingsSection());
  useEffect(() => {
    const back = () => setSection(readSettingsSection());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  function open(next: SettingsSection) {
    setSection(next);
    const url = new URL(location.href);
    url.searchParams.set("section", next);
    window.history.pushState({}, "", url.pathname + url.search);
  }
  return (
    <main className="settings-page" id={active ? "main-content" : undefined} tabIndex={-1}>
      <PageHeading title="Settings" description="Your own settings for MathsDock, and how the booklets, Cover and ideas work." />
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {settingsSections.map((s) => <button key={s.id} type="button" aria-pressed={section === s.id} onClick={() => open(s.id)}>{s.name}</button>)}
        </nav>
        <div className="settings-body">
          {section === "how-it-works" && <HowItWorks />}
        </div>
      </div>
    </main>
  );
}
