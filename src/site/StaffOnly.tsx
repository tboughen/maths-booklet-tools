import { PageHeading } from "./PageHeading";
import { pageHref } from "./registry";

/**
 * Shown to a guest teacher on a school-only page (the Question bank, Paper builder and Assessment follow-up): the exam
 * papers are licensed to the school (docs/release/STAFF-SIGN-IN.md, Guests). The site refuses the papers anyway.
 */
export default function StaffOnly({ active }: { active: boolean }) {
  return (
    <main className="site-overview site-not-found" id={active ? "main-content" : undefined} tabIndex={-1}>
      <PageHeading
        title="For school staff only"
        description="This page uses exam papers that only staff at the school may use. As a guest you can use the Diagram builder, Live tools, the Worksheet, Starter and Booklet builders, and the Resource library."
      />
      <nav aria-label="Where to go next" className="site-not-found-links">
        <a href={pageHref("home")}>Home</a>
        <a href={pageHref("booklet-tools")}>Diagram builder</a>
        <a href={pageHref("library")}>Resource library</a>
        <a href={pageHref("live-tools")}>Live tools</a>
      </nav>
    </main>
  );
}
