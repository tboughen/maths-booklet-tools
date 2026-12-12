import { pageHref } from "./routes";

/**
 * Footer for the home, All tools and not-found pages (improvement list S4, S65): who runs the
 * site, what it is for, and a short privacy notice. Editors and the question bank keep their
 * full-height working areas, so they have no footer.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer" aria-label="About MathsDock">
      <div className="site-footer-inner">
        <section aria-labelledby="site-footer-about">
          <h2 id="site-footer-about">About</h2>
          <p>
            MathsDock is made by Tim Boughen for maths department staff. It is a
            staff-only site: you sign in with a code sent to your email.
          </p>
          <p>
            Spotted a mistake in a question, a mark scheme or a tool? Tell Tim,
            with the page address and what you expected to see.
          </p>
          <p>
            <a href={`${pageHref("settings")}?section=how-it-works`}>How MathsDock works</a>: how
            lessons, changes and Cover are built and checked, and where to suggest an improvement.
          </p>
        </section>
        <section aria-labelledby="site-footer-privacy">
          <h2 id="site-footer-privacy">Privacy</h2>
          <p>
            No accounts, no analytics and no advertising. Signing in sets one
            Cloudflare Access cookie that proves you are signed in.
          </p>
          <p>
            Diagrams, papers and any results file you open in Assessment
            follow-up stay in your browser on this device. MathsDock never
            uploads them.
          </p>
          <p>
            Your Settings (teacher code, library year, tool view, favourite
            tools, house style and classes) and your pens are kept on the site
            in a private file only you can read, so they follow you to any
            computer. If you share where a class is up to, colleagues see only
            the booklet and side, never your ink.
          </p>
          <p>
            The MathsDock diagram service for ChatGPT and Claude is separate: it
            only receives what the assistant sends it.
          </p>
        </section>
      </div>
    </footer>
  );
}
