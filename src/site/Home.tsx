import { useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactElement } from "react";
import { ArrowRight, Search } from "lucide-react";
import { bookletTools, liveToolGroups, liveToolLinks, pageHref, hubsFor, siteSection } from "./registry";
import { useFavouriteToolList } from "./favouriteTools";
import { useIsGuest } from "./siteSettings";
import { searchHome, type Icon } from "./homeSearch";
import { useRecentWork, whenText, type RecentWork } from "./recentWork";
import "./home.css";

/** What a "Carry on" card says about a place, or nothing if the place no longer exists. */
function carryOn(work: RecentWork) {
  const tool = bookletTools.find((t) => t.id === work.id);
  if (tool) return { href: pageHref(tool.id), icon: tool.icon as Icon, kind: "Diagram builder", name: tool.name, action: "Open diagram" };
  if (work.id === "worksheets") return { ...pick("worksheets"), name: "Your worksheet", action: "Open worksheet" };
  if (work.id === "starters") return { ...pick("starters"), name: "Your silent starters", action: "Open starters" };
  if (work.id === "booklets") return { ...pick("booklets"), name: "Your booklet", action: "Open booklet" };
  if (work.id === "paper-builder") return { ...pick("paper-builder"), name: "Paper in progress", action: "Review paper" };
  return null;
}
const pick = (id: "worksheets" | "starters" | "booklets" | "paper-builder") => {
  const s = siteSection(id);
  return { href: s.href, icon: s.icon as Icon, kind: s.name as string };
};

/** Small pictures of the live tools, drawn in the live-tool blue. */
const livePictures: Record<(typeof liveToolLinks)[number]["id"], ReactElement> = {
  nets: <svg viewBox="0 0 64 44" aria-hidden="true"><g fill="#fff" stroke="#0a72c9" strokeWidth="1.2"><rect x="26" y="4" width="10" height="10" /><rect x="16" y="14" width="10" height="10" /><rect x="26" y="14" width="10" height="10" /><rect x="36" y="14" width="10" height="10" /><rect x="26" y="24" width="10" height="10" /></g><path d="M26 34h10l-3 6H23z" fill="#0a72c9" opacity=".35" /></svg>,
  graph: <svg viewBox="0 0 64 44" aria-hidden="true"><path d="M8 4v36M4 36h56" stroke="#14263d" strokeWidth=".8" /><path d="M8 34 56 8" stroke="#0a72c9" strokeWidth="1.8" /><path d="M20 39h36" stroke="#0a72c9" strokeWidth=".8" /><circle cx="40" cy="39" r="2.6" fill="#0a72c9" /></svg>,
  quad: <svg viewBox="0 0 64 44" aria-hidden="true"><path d="M32 3v38M4 30h56" stroke="#14263d" strokeWidth=".8" /><path d="M10 4Q32 62 54 4" stroke="#0a72c9" strokeWidth="1.8" fill="none" /><path d="M32 8v32" stroke="#0a72c9" strokeWidth=".8" strokeDasharray="2 2" /><circle cx="32" cy="33" r="2.4" fill="#0a72c9" /></svg>,
  chance: <svg viewBox="0 0 64 44" aria-hidden="true"><path d="M8 4v36M4 38h56" stroke="#14263d" strokeWidth=".8" /><path d="M8 20h50" stroke="#0a72c9" strokeWidth=".8" strokeDasharray="2 2" /><path d="M12 8 18 30 24 14 30 26 36 18 42 23 48 19 54 21" stroke="#0a72c9" strokeWidth="1.6" fill="none" /></svg>,
  escape: <svg viewBox="0 0 64 44" aria-hidden="true"><path d="M32 4 46 34H18z" fill="#fff" stroke="#0a72c9" strokeWidth="1.2" /><path d="M29 34h6v6h-6z" fill="#0a72c9" opacity=".35" /><path d="M22 26q10 5 20 0M25 18q7 4 14 0" stroke="#0a72c9" strokeWidth=".8" fill="none" /><circle cx="27" cy="27.5" r="1.6" fill="#0a72c9" /><circle cx="36" cy="28" r="1.6" fill="#0a72c9" /><circle cx="30" cy="19.5" r="1.6" fill="#0a72c9" /><circle cx="32" cy="4" r="2.4" fill="#0a72c9" /></svg>,
  frost: <svg viewBox="0 0 64 44" aria-hidden="true"><path d="M20 40V18Q20 4 32 3q12 1 12 15v22z" fill="#fff" stroke="#0a72c9" strokeWidth="1.2" /><path d="M32 3v37M20 22h24M20 31h24M26 22v18M38 22v18" stroke="#0a72c9" strokeWidth=".7" /><path d="M20 18Q20 4 32 3v19H20z" fill="#0a72c9" opacity=".35" /><path d="M38 31h6v9h-6zM26 22h6v9h-6z" fill="#0a72c9" opacity=".35" /><path d="M50 8v6M47 11h6M48 9l4 4M52 9l-4 4" stroke="#0a72c9" strokeWidth=".8" /></svg>,
};

/**
 * Home, the start page (docs/tools/APP-HOUSE-STYLE.md): one search box, then four hubs for the pages
 * used most (Question bank, Resource library, Diagram builder and Live tools), each holding the
 * pages that belong with it, then the work to carry on with.
 */
export default function Home() {
  const [query, setQuery] = useState("");
  const guest = useIsGuest();
  const root = useRef<HTMLElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const favourites = useFavouriteToolList();
  const recent = useRecentWork().flatMap((work) => {
    const card = carryOn(work);
    return card ? [{ ...card, work }] : [];
  }).slice(0, 3);
  const found = searchHome(query);

  // Press / anywhere on this page to search, unless typing in a field already. A layout effect,
  // so the key works from the moment the box can be seen.
  useLayoutEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!root.current || root.current.closest("[hidden]")) return;
      if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable='true']")) return;
      event.preventDefault();
      box.current?.focus();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const links = () => [...(list.current?.querySelectorAll<HTMLAnchorElement>("a") ?? [])];
  function boxKeys(event: ReactKeyboardEvent<HTMLInputElement>) {
    // Enter that confirms composed text, or carries a modifier key, is not a request to open a result.
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === "Enter") links()[0]?.click();
    else if (event.key === "ArrowDown" && links().length) {
      event.preventDefault();
      links()[0].focus();
    } else if (event.key === "Escape" && query) {
      event.preventDefault();
      setQuery("");
    }
  }
  function listKeys(event: ReactKeyboardEvent<HTMLUListElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Escape") return;
    event.preventDefault();
    const all = links(), at = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "Escape") {
      setQuery("");
      box.current?.focus();
    } else if (event.key === "ArrowDown") all[Math.min(at + 1, all.length - 1)]?.focus();
    else if (at <= 0) box.current?.focus();
    else all[at - 1].focus();
  }

  return (
    <main ref={root} className="site-home" id="main-content" aria-label="Home" tabIndex={-1}>
      <div className="home-start">
        <h1 tabIndex={-1}>What do you need today?</h1>
        <div className="home-search" role="search">
          <label>
            <span className="sr-only">Search MathsDock</span>
            <Search size={18} aria-hidden="true" />
            <input ref={box} type="search" value={query} placeholder="Search pages and diagram tools, or type a Sparx code" autoComplete="off" spellCheck={false} onChange={(event) => setQuery(event.target.value)} onKeyDown={boxKeys} />
            {!query && <kbd aria-hidden="true">/</kbd>}
          </label>
          <p className="sr-only" role="status">
            {query.trim() ? (found.length ? `${found.length} ${found.length === 1 ? "result" : "results"}` : "Nothing found") : ""}
          </p>
          {found.length > 0 && (
            <ul ref={list} className="home-results" aria-label="Search results" onKeyDown={listKeys}>
              {found.map((item) => (
                <li key={item.key}>
                  <a href={item.href}>
                    <item.icon size={20} aria-hidden="true" />
                    <span><b>{item.name}</b><small>{item.note}</small></span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {query.trim() && !found.length && (
            <p className="home-none">Nothing found. Try a tool’s name, a topic such as Pythagoras, or a Sparx code such as U332. To search exam questions by topic, open the Question bank.</p>
          )}
        </div>
      </div>

      <div className="home-hubs">
        {hubsFor(guest).map(({ id, groups }) => {
          const s = siteSection(id);
          return (
            <section key={id} className={`home-card home-hub${id === "live-tools" ? " is-live" : ""}`} aria-labelledby={`home-hub-${id}`}>
              <div className="home-hub-head">
                <span className="home-tool-icon"><s.icon size={28} aria-hidden="true" /></span>
                <div><h2 id={`home-hub-${id}`}>{s.name}</h2><p>{s.short}</p></div>
              </div>
              <a className="home-hub-open" href={s.href}>Open {s.name.toLowerCase()} <ArrowRight size={16} aria-hidden="true" /></a>
              {groups.map((group) => (
                <div key={group.heading} className="home-hub-group">
                  <h3>{group.heading}</h3>
                  {group.items.map((item) => {
                    const p = siteSection(item);
                    return <a key={item} className="home-sub" href={p.href}><p.icon size={18} aria-hidden="true" /><span><b>{p.name}</b><small>{p.short}</small></span></a>;
                  })}
                </div>
              ))}
              {id === "booklet-tools" && (
                <div className="home-hub-group">
                  <h3>Your favourites</h3>
                  {favourites.length ? (
                    <div className="home-favourites">
                      {favourites.slice(0, 6).map((tool) => (
                        <a key={tool.id} className="home-favourite" href={pageHref(tool.id)}>
                          <span className="home-picture"><img src={tool.preview.src} alt="" /></span>
                          <b><tool.icon size={14} aria-hidden="true" />{tool.name}</b>
                        </a>
                      ))}
                    </div>
                  ) : null}
                  {/* Home shows six favourites, four on a laptop; the rest are a click away. */}
                  {favourites.length > 4 && <a className="home-fav-more" data-wide={favourites.length > 6} href={pageHref("booklet-tools")}>All {favourites.length} favourites <ArrowRight size={14} aria-hidden="true" /></a>}
                  {!favourites.length && (
                    <p className="home-empty">No favourites yet. Press the star on any tool in the Diagram builder to keep it here.</p>
                  )}
                </div>
              )}
              {id === "live-tools" && liveToolGroups.map((g) => (
                <div key={g.id} className="home-hub-group">
                  <h3>{g.heading}</h3>
                  {liveToolLinks.filter((tool) => tool.group === g.id).map((tool) => (
                    <a key={tool.id} className="home-live" href={tool.href} title={tool.short}>{livePictures[tool.id]}<span><b>{tool.name}</b><small>{tool.short}</small></span></a>
                  ))}
                </div>
              ))}
            </section>
          );
        })}
      </div>

      {recent.length > 0 && (
        <section className="home-section" aria-labelledby="home-carry-on">
          <h2 id="home-carry-on">Carry on <small>saved on this device</small></h2>
          <div className="home-carry">
            {recent.map(({ work, href, icon: CardIcon, kind, name, action }) => (
              <a key={work.id} className="home-card home-carry-card" href={href}>
                <span className="home-kind"><CardIcon size={14} aria-hidden="true" />{kind}</span>
                <b>{name}</b>
                <span className="home-meta">{work.detail ? `${work.detail} · changed ${whenText(work.at)}` : `Changed ${whenText(work.at)}`}</span>
                <span className="home-action">{action} <ArrowRight size={15} aria-hidden="true" /></span>
              </a>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
