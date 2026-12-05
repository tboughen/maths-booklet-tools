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
| Me, Preferences | Each teacher's own settings, saved on the site | Next PR |
| My classes | Each teacher's classes for a school year, and the per-class sharing toggle | PR after that |

## How it works

`src/settings/howItWorks.ts` holds the words; `HowItWorks.tsx` draws them. Four lanes, in the Noticeboard's
colours: **A new lesson** (blue), **A change to a lesson** (purple), **Cover** (teal, Cover only) and **An idea**
(navy). Each lane is a row of steps. A step Tim decides has a dashed orange border; an automatic check that must
pass has a green border. Steps an editor may also take (Checked, answering an idea) say so in their words. A table under the lanes compares them (who starts it, when it runs, script checks,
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
