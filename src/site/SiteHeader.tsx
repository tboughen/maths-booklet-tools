import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { pageHref, sectionName, siteSections, type PageId, type SectionId } from "./registry";
import { useRebuiltCount } from "./rebuiltCount";
import { SettingsIcon } from "./MathsDockIcons";

export function SiteHeader({ page, section }: { page: PageId; section: SectionId }) {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // The library page loads feedback itself and announces the count.
  const rebuilt = useRebuiltCount(page !== "library");
  const booklet = page !== "question-bank" && page !== "home" && page !== "assessment-follow-up" && page !== "worksheets" && page !== "starters" && page !== "booklets" && page !== "library" && page !== "live-tools" && page !== "settings" && page !== "not-found";
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    }
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); button.current?.focus(); }
    }
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", dismiss); window.removeEventListener("keydown", key); };
  }, [open]);
  return <header ref={header} className="site-navigation" onClick={event => {
    if ((event.target as HTMLElement).closest("a")) setOpen(false);
  }}>
    <div className="site-navigation-row">
      <a className="site-brand" href={pageHref("home")} aria-label="Maths Dock home"><img className="site-brand-logo" src={`${import.meta.env.BASE_URL}brand/mathsdock-logo-inverse.svg?v=2189ff58a13f`} width="1501" height="326" alt="Maths Dock" /></a>
      <button ref={button} type="button" className="site-menu-toggle" aria-expanded={open} aria-controls="site-sections" onClick={() => setOpen(!open)}>{open ? <X size={18} /> : <Menu size={18} />}<span>{page === "home" || page === "settings" ? "Sections" : booklet ? "Diagram builder" : sectionName(section)}</span><ChevronDown size={14} /></button>
      <nav id="site-sections" aria-label="Main sections" className={`site-sections${open ? " is-open" : ""}`}>
        {siteSections.map(item => <a key={item.id} href={item.href} aria-current={section === item.id ? "page" : item.id === "booklet-tools" && booklet ? "true" : undefined}><item.icon size={16} aria-hidden="true" />{item.name}{item.id === "library" && rebuilt > 0 && <span className="site-rebuilt-count" title={`${rebuilt} rebuilt from your feedback`}>{rebuilt}<span className="sr-only"> rebuilt from your feedback</span></span>}</a>)}
        {/* On a phone Settings is the menu's last item: the bar has no room beside the Menu button. */}
        <a className="site-sections-settings" href={pageHref("settings")} aria-current={page === "settings" ? "page" : undefined}><SettingsIcon size={16} aria-hidden="true" />Settings</a>
      </nav>
      {/* After the pages in the reading order; its label hides where the bar is short of room (site.css), never its name. */}
      <a className="site-settings" href={pageHref("settings")} aria-current={page === "settings" ? "page" : undefined} title="Settings"><SettingsIcon size={16} aria-hidden="true" /><span className="site-settings-label">Settings</span></a>
    </div>
  </header>;
}
