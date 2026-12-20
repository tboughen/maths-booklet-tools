import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { hubOf, liveToolGroups, liveToolLinks, pageHref, sectionName, hubsFor, siteSection, type PageId, type SectionId } from "./registry";
import { useFavouriteToolList } from "./favouriteTools";
import { useRebuiltCount } from "./rebuiltCount";
import type { Icon } from "./homeSearch";
import { SettingsIcon } from "./MathsDockIcons";
import { useIsGuest } from "./siteSettings";

/** A page in a hub's menu. Its name is the link's name; the line under it describes it. */
function MenuLink({ href, name, note, icon: PageIcon, current, className }: { href: string; name: string; note?: string; icon: Icon; current?: "page"; className?: string }) {
  const noteId = useId();
  return <a className={className} href={href} aria-current={current} aria-label={name} aria-describedby={note ? noteId : undefined}><PageIcon size={18} aria-hidden="true" /><span><b>{name}</b>{note && <small id={noteId}>{note}</small>}</span></a>;
}

/**
 * The top bar: the four hubs (docs/tools/APP-HOUSE-STYLE.md). Each hub's name goes straight to its page,
 * and the arrow beside it opens a menu of the pages that belong with it. On a phone the Sections button
 * lists every hub with its pages underneath.
 */
export function SiteHeader({ page, section }: { page: PageId; section: SectionId }) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const header = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const favourites = useFavouriteToolList();
  const guest = useIsGuest();
  // The library page loads feedback itself and announces the count.
  const rebuilt = useRebuiltCount(page !== "library");
  const hub = hubOf(section);
  const booklet = hub === "booklet-tools" && section !== "booklet-tools";
  useEffect(() => {
    if (!open && !menu) return;
    function dismiss(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) { setOpen(false); setMenu(null); }
    }
    // Escape closes the menu first, and only the menu: the page under it does not also hear it.
    function key(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      if (menu) {
        header.current?.querySelector<HTMLButtonElement>(`[aria-controls="site-menu-${menu}"]`)?.focus();
        setMenu(null);
      } else { setOpen(false); button.current?.focus(); }
    }
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", dismiss); window.removeEventListener("keydown", key, true); };
  }, [open, menu]);
  const current = (id: SectionId) => (section === id ? "page" : undefined);
  return <header ref={header} className="site-navigation" onClick={event => {
    if ((event.target as HTMLElement).closest("a")) { setOpen(false); setMenu(null); }
  }}>
    <div className="site-navigation-row">
      <a className="site-brand" href={pageHref("home")} aria-label="Maths Dock home"><img className="site-brand-logo" src={`${import.meta.env.BASE_URL}brand/mathsdock-logo-inverse.svg?v=2189ff58a13f`} width="1501" height="326" alt="Maths Dock" /></a>
      <button ref={button} type="button" className="site-menu-toggle" aria-expanded={open} aria-controls="site-sections" onClick={() => setOpen(!open)}>{open ? <X size={18} /> : <Menu size={18} />}<span>{page === "home" || page === "settings" ? "Sections" : booklet ? "Diagram builder" : sectionName(section)}</span><ChevronDown size={14} /></button>
      <nav id="site-sections" aria-label="Main sections" className={`site-sections${open ? " is-open" : ""}`}>
        {hubsFor(guest).map(({ id, groups }) => {
          const s = siteSection(id);
          const isOpen = menu === id;
          return <div key={id} className={`site-hub${id === "live-tools" ? " is-live" : ""}`} onBlur={(event) => {
            // A menu closes when the keyboard leaves its hub, so it never covers what has focus.
            if (isOpen && !event.currentTarget.contains(event.relatedTarget as Node | null)) setMenu(null);
          }}>
            <span className="site-hub-row">
              <a className="site-hub-link" href={s.href} aria-current={section === id ? "page" : hub === id ? "true" : undefined}><s.icon size={16} aria-hidden="true" />{s.name}{id === "library" && rebuilt > 0 && <span className="site-rebuilt-count" title={`${rebuilt} rebuilt from your feedback`}>{rebuilt}<span className="sr-only"> rebuilt from your feedback</span></span>}</a>
              <button type="button" className="site-hub-more" aria-expanded={isOpen} aria-controls={`site-menu-${id}`} aria-label={`More in ${s.name}`} onClick={() => setMenu(isOpen ? null : id)}><ChevronDown size={14} aria-hidden="true" /></button>
            </span>
            <div id={`site-menu-${id}`} className={`site-menu${isOpen ? " is-open" : ""}`}>
              <MenuLink className="site-menu-main" href={s.href} current={current(id)} icon={s.icon} name={s.name} note={s.short} />
              {groups.map((group) => <div key={group.heading} className="site-menu-group">
                <p className="site-menu-heading">{group.heading}</p>
                {group.items.map((item) => {
                  const p = siteSection(item);
                  return <MenuLink key={item} href={p.href} current={current(item)} icon={p.icon} name={p.name} note={p.short} />;
                })}
              </div>)}
              {id === "booklet-tools" && <div className="site-menu-group">
                <p className="site-menu-heading">Your favourites</p>
                {favourites.length ? favourites.slice(0, 6).map((tool) => <MenuLink key={tool.id} href={pageHref(tool.id)} current={current(tool.id)} icon={tool.icon as Icon} name={tool.name} />)
                  : <p className="site-menu-note">Star a diagram tool to keep it here.</p>}
                {favourites.length > 6 && <a className="site-menu-more" href={pageHref("booklet-tools")}>All {favourites.length} favourites</a>}
              </div>}
              {id === "live-tools" && liveToolGroups.map((g) => <div key={g.id} className="site-menu-group">
                <p className="site-menu-heading">{g.heading}</p>
                {liveToolLinks.filter((tool) => tool.group === g.id).map((tool) => <MenuLink key={tool.id} href={tool.href} icon={s.icon} name={tool.name} note={tool.short} />)}
              </div>)}
            </div>
          </div>;
        })}
        {/* On a phone Settings is the menu's last item: the bar has no room beside the Menu button. */}
        <a className="site-sections-settings" href={pageHref("settings")} aria-current={page === "settings" ? "page" : undefined}><SettingsIcon size={16} aria-hidden="true" />Settings</a>
      </nav>
      {/* After the pages in the reading order; its label hides where the bar is short of room (site.css), never its name. */}
      <a className="site-settings" href={pageHref("settings")} aria-current={page === "settings" ? "page" : undefined} title="Settings"><SettingsIcon size={16} aria-hidden="true" /><span className="site-settings-label">Settings</span></a>
    </div>
  </header>;
}
