# Settings and How MathsDock works

Tim, 4-5 December 2026 (plan and mock-up https://claude.ai/artifact/KRsYq4xbaKmBxgGR8YHziM; Tim chose every
recommended option on 5 December, with one change: sharing where a class is up to is a toggle each teacher controls).

**Settings** is the last item on the app bar, at its right end (`/settings`): its icon and name from 1,600 px wide, its
icon alone below that, and the last item in the Menu on a phone (APP-HOUSE-STYLE.md, App bar). It is not one of the main pages in
`siteSections`, so Home and the page list do not show it. The section is in the address, `?section=`, so a link can
open one directly. The page is `src/settings/SettingsPage.tsx`.

| Section | What it holds | State |
| --- | --- | --- |
| How it works | How work reaches the Resource library, for every member of staff | Built (first PR) |
| Me, Preferences | Each teacher's own settings, saved on the site | Built (second PR) |
| My classes | Each teacher's classes for a school year, and the per-class sharing toggle | Built (third PR) |

## How it works

`src/settings/howItWorks.ts` holds the words; `HowItWorks.tsx` draws them. Four lanes, in the Noticeboard's
colours: **A new lesson** (blue), **A change to a lesson** (purple), **Cover** (teal, Cover only) and **An idea**
(navy). Each lane is a row of steps. A step Tim decides has a dashed orange border; an automatic check that must
pass has a green border. Steps any teacher takes (Checked; for cover, the teacher who asked checks it) are plain steps (Tim, 8 Dec 2026); answering an idea says an editor may also take it. A table under the lanes compares them (who starts it, when it runs, script checks,
reviewers, where it lands, files, typical wait). Each lane has a **Show the technical detail** fold naming the
scripts, open to everyone (it holds nothing private).

**Suggest an improvement** sits under every step. It opens a box under the lane (switching step clears the words; closing it returns focus to the step's button); **Share idea** sends an idea
tagged **How MathsDock works** (`process`) with the step named, such as "Cover › Script checks only" (lane title ›
step title, at most 80 characters), to `POST /api/library/ideas`. It appears in the Noticeboard's Ideas column as
"How it works: Cover › Script checks only", and its issue title starts with the step. The Ideas column links back
here (**See how MathsDock works**), and so does the footer. The Noticeboard's own tag picker does not offer How MathsDock
works (`pickableIdeaTags`), so every idea with that tag names its step.

Keep the words true. When the booklet build, the nightly run, Cover or Ideas change, change `howItWorks.ts` in the
same pull request. `src/settings/howItWorks.test.tsx` fails if the facts it explains disappear from
`docs/content/RESOURCE-LIBRARY.md` or `docs/content/COVER-REQUESTS.md` (Cover has no reviewers, about 15 minutes,
the 10 PM card, ideas never queued, only editors queue changes).

## Me and Preferences

**Me** shows who is signed in (the Cloudflare Access email and the name made from it) and the teacher code
(two to four capital letters; an invalid code stays in the box with a specific error and is not saved). **Preferences**
holds the Resource library year, the tool view (pictures, compact, topics), the house style for new worksheets,
favourite tools (remove only; add them with the star on the tools page), the Present construction tools (stay put or hide
after each step, and Normal / Slow / No motion; PRESENT-BOOKLETS.md "Construction tools") and notes on pens and the print-size check.
Every change shows **Saving… / Saved** and offers **Undo**.

These settings are the existing browser keys (`mathsdock.teacherCode`, `libraryYear`, `toolsView`, `favouriteTools`,
`houseStyle`, `modelTools`, `libraryPins`: the copy of each library booklet the teacher chose to keep using, RESOURCE-LIBRARY.md "Your version"); each page still reads them there. `src/site/siteSettings.ts` is the one place that writes them.
`rememberSetting()` writes the key and marks that setting changed (`mathsdock.settingsChanged`). When the site opens,
and 600 ms after each change once the site has answered, it reads `GET /api/settings`, keeps the settings changed on
this computer, takes every other one from the site and saves the result with `PUT /api/settings`. So a tab left open
for hours cannot undo a change made on another computer, and no computer's clock decides anything: the site stamps
each save (`mathsdock.settingsUpdated` holds the stamp this browser last matched). Each save names the copy it was made from (`version`, the R2
ETag); if another computer saved in between, the site answers 409 and the browser reads again and merges once more. A
failed save is tried again when the computer is back online or the tab is shown again. The first time a computer meets
the site, it also keeps any setting it had that the site lacks (so a setting cleared on another computer can come back
from a computer that never met the site; clear it again). Without the site (the dev server, a booklet in Word,
offline) nothing is sent and changes stay marked for next time. Pens keep their own file (`/api/pens`). The print-size
check stays per computer, because each screen measures differently. The library year changes only when a teacher picks
a year (the Year buttons or Settings), not when a link opens another year.

The Worker (`scripts/cloudflare/teacher-settings.mjs`) keeps one private R2 file per teacher,
`teacher-settings/<email hash>.json` (at most 16,000 bytes), and only that teacher can read or write it. A save made from an older copy is refused (409). It keeps only
the fields above and refuses anything malformed (STAFF-SIGN-IN.md).

## My classes

Each teacher types the classes they teach (letters and digits only, as Present keeps them: "9 t" becomes 9T), up to 20 a year.
A class belongs to a school year ("2026-27", from 1 September in the UK), so a new year starts with an empty list; last
year's classes are listed under the box (with Remove) and never shared, and older ones are dropped at the next save. The list is one more setting (`mathsdock.myClasses`, `classes` in
the site file), so it follows the teacher like the rest, with Undo.

**Let colleagues see where this class is up to** is a switch on each class, off until the teacher turns it on (Tim,
5 December 2026). What colleagues see is the place only: the booklet and the side Present stopped at for that class
this school year, from the teacher's Present record on the site. Never ink, never an email address, and nothing
saved only on one computer. They see it in three places:

- a grey chip on the unit in the Resource library, such as "9T · lesson 6 (TB)";
- **Where classes are up to**, the second card in My classes, with a link to the unit;
- one line in their Noticeboard Inbox the first time a class is shared ("TB now shares where 9T is up to: A7 lesson 6,
  side 4"), which then drops off like any other notice. Turning sharing off and on again does not repeat it
  (`sharedAt` is kept).

Present lists the teacher's classes first, then recent classes not among them; the lesson request and Cover forms
suggest them as you type.

`GET /api/settings/classes` (`sharedClasses` in `scripts/cloudflare/teacher-settings.mjs`) lists every shared class
this school year for any signed-in member of staff: class, teacher code, when first shared, whether it is the asker's
own, and the newest build saved in `present-ink/<hash>/<class>/` since 1 September with the side it stopped at (no side if
that newest record saved none). It reads each teacher's settings file, in batches of 25 at once, so it costs one R2 read
a teacher and two a shared class; it stops at 250 teachers and 150 shared classes, inside a Worker's 1,000 calls.

## Guests

Tim, 9 December 2026: the site admins (the Worker secret `GUEST_ADMINS`) see a Guests section, where they give a
teacher from another school access until a last day (default 30 days ahead, at most a year). A guest can use the
Diagram builder, Live tools, the Worksheet, Starter and Booklet builders and the Resource library (view, download,
Present); the Question bank, Paper builder and Assessment follow-up are hidden from them and show "For school staff
only" if opened, unless the admin ticks Exam papers for that guest (a teacher at another Edexcel school). My classes is
always hidden from guests. Me shows a guest their last day. "End now" ends a guest at once and signs
them out; adding, changing and ending can each be undone. How the site lets guests through sign-in, and the one-off
Cloudflare setup, are in `docs/release/STAFF-SIGN-IN.md` (Guests).
