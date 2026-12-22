# Staff sign-in and the gated question bank

MathsDock is an internal tool for staff at Tim's school. Cloudflare Access (email
one-time codes) sits in front of the website. Decided 31 October 2026.

Since 31 October 2026 there is **one** Access application, `MathsDock question
bank`, covering the whole host `mathsdock.co.uk`. It allows the school email
domain only (policy `School staff only`) plus the release service token (policy
`Release checks`).

Do not split the site into a whole-host app and a `/bank` path app. The website
loads `/bank/catalogue-index.json`, `/bank/catalogue-papers/*` and `/bank/assets/*`
with background requests, and
each Access application needs its own token: a request to the second app is
redirected to the team sign-in page, which a background request cannot follow,
so the bank fails with "network error". This happened on 31 October.

Guest teachers from other schools are let in by a second policy on the same
application (see Guests below), and the Worker, not a second path-based
application, keeps them out of the question bank.

`preview.mathsdock.co.uk` is added back to the application once the preview
Worker has been deployed to that custom domain; until then the name does not
resolve and Access would redirect to it after sign-in.

## Guests

Tim decided on 9 December 2026 that teachers from other schools may have
temporary access: the diagram tools, Live tools, the Worksheet, Starter and
Booklet builders, and the Resource library to view, download and Present. Exam
papers stay school-only, except for a guest marked "Exam papers" (a teacher at
another Edexcel school, Tim 9 December 2026), who may also read `/bank/*`.
Problem reports, library feedback and requests, the list of shared classes and
the post-16 (A level) questions under `/bank/post16/` (Tim, 22 December 2026)
stay school-only for every guest, even one marked "Exam papers". Their question
files are named by content hash, so keeping guests from the post-16 catalogues
keeps them from the questions; the Question Bank hides its Qualification choice
from guests and says "A level questions are for school staff only." if the site
refuses them (`docs/content/QUESTION-CUTS.md`, Post-16 qualifications).

- **Who is who.** `STAFF_DOMAINS` (in `wrangler.jsonc`, `hanleycastlehs.org.uk`)
  names the school's email domains. Anyone else is a guest only while they are on
  the guest list and not past their last day. Without `STAFF_DOMAINS` the Worker
  answers 503 (fails closed), and the promoter refuses to deploy.
- **The guest list** is `site-access/guests.json` in the `BANK` bucket. Tim (and
  anyone in the Worker secret `GUEST_ADMINS`, comma-separated emails) edits it in
  Settings > Guests through `GET`, `POST` and `DELETE /api/guests`. A guest has an
  email, a last day (default 30 days, at most a year), an optional note and an
  optional `papers: true`.
- **Access.** The application has an Allow policy for the Access group `MathsDock
  guests`. Every change to the list rewrites that group through the Cloudflare
  API, so adding a guest needs no dashboard visit; ending a guest also revokes
  their Access sessions. This needs three Worker secrets: `CF_API_TOKEN` (an API
  token with Account > Access: Organizations, Identity Providers, and Groups >
  Edit), `CF_ACCOUNT_ID` and `ACCESS_GUEST_GROUP_ID`. Without them the list is
  still kept, but guests cannot sign in, and Settings says so.
- **The Worker check.** `route()` in `site-worker.mjs` decides who is asking
  (`guest-access.mjs`, `whoIsIt`) before each handler. A guest reaches only the
  paths `guestMay()` allows; a guest past their last day, or anyone else Access
  let in, is refused. `run_worker_first` covers all of `/bank/*`, so the static
  catalogue files go through the same check. Staff and the release service token
  are unaffected. A token without an email counts as the release service token only
  when it carries a `common_name` (and, if the Worker secret
  `RELEASE_SERVICE_TOKEN_ID` is set, only when that is its client ID).
- **Every night** at 03:15 UTC (the Worker's cron trigger) guests past their
  last day leave the list and the group and are signed out, and the group is
  rewritten from the list, undoing any hand edits.

### One-off dashboard setup (Tim)

Do this only after the release that contains the Worker check is live. Before
then, a guest let in by Access could reach the question bank.

1. Zero Trust > Access > Access groups (Reusable components > Groups): create or
   edit `MathsDock guests`. Include rule: Emails, add the first guest. Save, and
   copy the group ID from its address or details.
2. Access > Applications > `MathsDock question bank` > Policies: add an Allow
   policy `MathsDock guests` whose Include is the group `MathsDock guests`. Keep
   `School staff only` and `Release checks` as they are.
3. My Profile > API Tokens > Create token > Custom token, named `MathsDock site
   guests`: Account > Access: Organizations, Identity Providers, and Groups >
   Edit, for this account only. Copy the token.
4. Workers & Pages > `mathsdock` > Settings > Variables and Secrets: add three
   **Secrets** (secrets survive deploys; plain variables do not): `CF_API_TOKEN`
   (the token), `CF_ACCOUNT_ID` (Account ID, shown on the account home page) and
   `ACCESS_GUEST_GROUP_ID` (from step 1). Add the secret `GUEST_ADMINS` with
   Tim's school email.
5. Open Settings > Guests on the site: it should say guest sign-in is set up.
6. Optional, tighter: add the secret `RELEASE_SERVICE_TOKEN_ID` with the release
   service token's Client ID, so no other email-less token counts as it.
7. After adding the first guest, check from the guest's sign-in that
   `https://mathsdock.co.uk/bank/catalogue-index.json` and
   `https://mathsdock.co.uk//bank/catalogue-index.json` do not show the catalogue.

## How bank files are served

- Question files live in the private R2 bucket `maths-booklet-assets` under
  immutable keys `bank/assets/sha256/<sha256>.<pdf|png>`.
- The website Worker (`scripts/cloudflare/site-worker.mjs`, `main` in
  `wrangler.jsonc`) reads them through the `BANK` R2 binding. `run_worker_first`
  limits the script to `/bank/*` (static except `/bank/assets/*`; run first so guests stay out), `/library-data/*` (Resource library), `/api/report`, `/api/guests` and the `/api/library/*` routes (feedback, cover, edit), `/api/present/ink`, `/api/pens`, `/api/settings` and `/api/settings/classes`; every other path is plain Workers Static
  Assets.
- The browser fetches them from the same origin (`/bank/assets/...`), so the
  Access cookie covers them. There is no public asset origin and no CORS policy
  to maintain. The Cloudflare build sets `VITE_BANK_ASSET_ORIGIN` to `""`.
- The Worker checks the `Cf-Access-Jwt-Assertion` token again (issuer, audience =
  the Access application, expiry, RS256 signature against the team's certs). If
  `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` is unset it answers 503, and without a valid
  token 403, so a missing or mistyped Access rule fails closed.
- `POST /api/report` (Question bank, "Report a problem") also runs in the Worker.
  It checks the same Access token, then files the description as an issue in the
  private `tboughen/mathsdock-bank` repository with the question, view, link and
  the sender's Access email. It needs the Worker secret `REPORT_GITHUB_TOKEN`: a
  fine-grained token for that repository only, with Issues read and write, set with
  `npx wrangler secret put REPORT_GITHUB_TOKEN` (and `-c wrangler.preview.jsonc`
  for preview). Without it the dialog says reports are not set up yet.
- `GET` and `POST /api/library/feedback` (Resource library feedback) check the same
  token and keep staff comments as issues labelled `library-feedback` in the same
  repository, with the same `REPORT_GITHUB_TOKEN` (`docs/content/RESOURCE-LIBRARY.md`).
  The Worker secret `LIBRARY_EDITORS` (comma-separated emails) names who may queue,
  restore and close feedback; without it nobody can. Anyone signed in can comment.
- `GET` and `POST /api/library/edit` (booklets edited in the Booklet builder and saved to the
  library) check the same token, keep each edited lesson source in R2 under
  `library/edits/<sha256>/` with the list in `library/edits.json`, and alert Tim with an issue
  labelled `library-edit` (needs `REPORT_GITHUB_TOKEN`; without it the edit is still kept).
- `GET` and `PUT /api/present/ink` (Present's ink for each class) check the same token and keep each teacher's
  records in the `BANK` bucket under `present-ink/<hash of their email>/` (`docs/tools/PRESENT-BOOKLETS.md`).
- `GET` and `PUT /api/pens` (the screen pen's pens and highlighters) check the same token and keep one small
  object for each teacher in the `BANK` bucket at `pen-settings/<hash of their email>.json` (under 8 KB).
- `GET` and `PUT /api/settings` (each teacher's Settings: teacher code and preferences, `docs/tools/SETTINGS-PAGE.md`)
  check the same token and keep one small object for each teacher at `teacher-settings/<hash of their email>.json`
  (under 16 KB). GET also returns the teacher's own sign-in email and display name, for the Settings page.
- `GET /api/settings/classes` checks the same token and lists the classes teachers have chosen to share this school year,
  with the booklet and side Present last stopped at: place only, never ink or email addresses (`docs/tools/SETTINGS-PAGE.md`, My classes).
- Responses use `Cache-Control: private, max-age=31536000, immutable`, support
  `Range` (PDF.js) and `HEAD`, and carry `X-Robots-Tag: noindex`.

`ACCESS_TEAM_DOMAIN` (for example `https://mathsdock.cloudflareaccess.com`) and
`ACCESS_AUD` (the Access application's Application Audience tag) are set in
`wrangler.jsonc` and `wrangler.preview.jsonc`. Neither is secret. The promoter
refuses to deploy until both are set and the configuration keeps
`workers_dev: false`, `preview_urls: false`, the `BANK` binding and the bank-only
Worker route (`scripts/cloudflare/gated-config.mjs`).

## Release checks behind Access

Live checks authenticate with an Access service token from
`CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` (GitHub secrets for
`cloudflare.yml`; set them in the shell for a local preview run). The headers are
sent only to the site itself. After deploying, the promoter also confirms that the
bank answers 302/401/403 **without** the token (`verifyGate`), so a release cannot
succeed while the bank is open.

## Retired copies

- `assets.mathsdock.co.uk` (R2 custom domain): no longer used by the site. Tim
  removes it in the dashboard once the gated release is live.
- GitHub Pages fallback: the workflow was removed because Pages served an ungated
  copy of the bank. Tim unpublishes the Pages site.
- `mathsdock-preview` on workers.dev: the preview now uses
  `preview.mathsdock.co.uk` behind Access, with `workers_dev` and preview URLs off.

## Not affected

The MCP service on Render serves its own diagram downloads, so connector
downloads keep working. Its "open in editor" links point at
`https://mathsdock.co.uk/?tool=...`; the site upgrades them to the page's own
address (such as `/tools/venn`), and a teacher signs in once when they follow one.
Page addresses are served as the site's `index.html` by the assets
`single-page-application` fallback, so the one Access application covering the
whole domain gates them; only `/bank/*`, `/library-data/*`, `/api/report`, `/api/guests` and the `/api/library/*`, `/api/present/ink`, `/api/pens`, `/api/settings` and `/api/settings/classes` routes run the Worker script.
Guests can follow them once they are on the guest list.
