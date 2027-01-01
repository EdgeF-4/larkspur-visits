# Larkspur Visits: mobile security assessment

![17 front doors standing open before the fixes, and shut after](cover.png)

Own demo project. Invented company and people. Not client work.

A small home-care visit app (Expo + TypeScript + Supabase) with planted
security flaws, assessed against OWASP MASVS v2.1.0, fixed, and retested.
Target is this demo app only, run on localhost.

The report a client would read: **[report/REPORT.pdf](report/REPORT.pdf)**
(the full findings) and the one-page **[report/WRITEUP.pdf](report/WRITEUP.pdf)**.

## What is here

- `app/`, `src/`: the Expo Router app (sign in, visit list, visit notes
  with a photo, paid-plan unlock, a `larkspur://visit/<id>` deep link).
- `supabase/`: the Postgres schema, row level security policies, and
  two edge functions, as migrations.
- Two versions, tagged in your clone by the first script you run: `vulnerable`
  (commit 1bca116, the app as first built, seventeen flaws live: twelve
  planted for this exercise, plus five real ones: four found in a second pass
  started without the notes of the first, one found by running the app on an
  Android emulator) and `fixed` (commit 6b3bf80, all seventeen fixed, in commits
  named `Fix F-xx: ...`).
- `scripts/`: the test harness: `attack.mjs` (tries each flaw and
  prints OPEN/CLOSED with the real request and response), `normal.mjs` (twelve
  ordinary user journeys, must pass on both tags), `retest.mjs` (runs both of
  the above on both tags, builds the Android bundle and manifest, exports
  screenshots, and fails if a result does not match what the report says).
- `evidence/`: the raw, dated output of every run above.
- `report/`: `REPORT.html`/`.pdf` (the full report), `WRITEUP.html`/
  `.pdf` (the one-page summary), `findings.mjs`/`masvs.mjs` (the report's
  data), `diffs/` (the git diff of each fix).
- `cover.png` and the street in the report: one front door per finding, open as
  wide as the finding is severe. Rendered by `report/street/street.py` (Blender,
  `pip install bpy`), only needed again if a rating changes.
- `PRODUCT.md`, `DESIGN.md`: who the report is for and why it looks like this.
- `test/demo-photo.jpg`: a computer-made photo for the invented care note.

## Run it in 3 commands

```
npm install
npm test          # attack + normal use on both tags, plus unit tests; ~10 minutes
npm run report     # rebuilds report/REPORT.pdf, WRITEUP.pdf and cover.png from evidence/
```

`npm test` starts a local Supabase stack (Docker) on ports in the 56000s,
twice (once per tag), seeds invented data, builds the real Android artifact
with `npx expo export`/`npx expo prebuild`, runs the attack and normal-use
scripts against both, and stops the stack when done. It exits non-zero if any
result does not match this report. Other commands: `npm run attack` /
`npm run normal` (against the current working tree), `npm run screens`
(phone screenshots), `npm run unit`, `npm run mutation` (for every finding,
undoes just its own fix and confirms exactly that one reopens; saves
evidence/mutation.txt; slow, one full stack per finding), `npm start`
(Expo dev server).

These commands need no phone or emulator. Both builds were also installed and
attacked on an Android emulator once, by hand: logs and limits are in
`evidence/device/`.

## What was found (see REPORT.pdf for reproduction, fix, and retest)

This table, the counts, and the MASVS line below are generated from
`report/findings.mjs` and `report/masvs.mjs` by `npm run readme`; nothing
here is typed twice.

<!-- findings-table:start -->
| # | Severity | CVSS 3.1 | Finding |
|---|---|---|---|
| F-01 | Critical | 9.8 | Master database key is inside the app |
| F-02 | Critical | 9.1 | Door codes and emergency contacts are readable by anyone |
| F-03 | High | 8.2 | Visit photos are on public links |
| F-04 | High | 7.5 | Timesheet export returns any carer's visits on request |
| F-05 | High | 7.1 | Any signed-in user reads every agency's clients and notes |
| F-06 | High | 7.1 | Invite codes are short, predictable and can be guessed without limit |
| F-07 | Medium | 6.5 | A carer keeps a client's door code long after their last visit is done |
| F-08 | Medium | 5.7 | Login session is kept in plain app storage |
| F-09 | Medium | 5.4 | A link can mark a visit done and open an outside page |
| F-10 | Medium | 5.3 | Signup accepts a weak password with no email confirmation |
| F-11 | Medium | 4.6 | Tokens, door codes and health notes are written to the device log |
| F-12 | Medium | 4.3 | A manager can switch on the paid plan without paying |
| F-13 | Medium | 4.3 | A client family account can list every staff member in the agency |
| F-14 | Medium | 4.3 | A care note can be saved with a false date or another visit's photo |
| F-15 | Medium | 4.2 | Door codes and care notes stay on the phone after signing out |
| F-16 | Low | 3.1 | The Android app allows unencrypted traffic |
| F-17 | Low | 2.0 | Android backup is on and the app asks for permissions it does not use |

All 17: **OPEN** on `vulnerable`, **CLOSED** on `fixed` (12 were
planted for this exercise. The rest are real: a second pass over the fixed build found
4, and running the app on an Android emulator showed one more. All are also present on
`vulnerable`), measured
by `npm run retest` (evidence/attack-vulnerable.txt, evidence/attack-fixed.txt,
evidence/retest-summary.txt; the F-04 row there also explains a first fix that
was incomplete, caught in the second pass, and closed by a second fix; a final
review found two more incomplete fixes, F-05 and F-15, closed the same way). Normal
user journeys pass on both tags (evidence/normal-vulnerable.txt,
evidence/normal-fixed.txt). Also checked, same method, and found fine: The anon key and the project URL are inside the app; A user can write to their own profile row; Two components are exported in the Android manifest; Math.random appears in the app’s network code
(see REPORT.pdf, "Looks wrong, is fine").
<!-- findings-table:end -->

CVSS 3.1 base scores are computed with `ae-cvss-calculator`
(scripts/lib/cvss.mjs), not estimated by hand.

Mutation check (`npm run mutation`, evidence/mutation.txt): for every finding,
its own fix was undone in a throwaway copy of `fixed` and the attack script
was run again. All 17 isolate: exactly that finding reopens and no other.
F-02, F-05 and F-07 are used or extended by later migrations, so for those three the
open access is put back by one extra migration instead of removing the commit.

## MASVS coverage

<!-- masvs-summary:start -->
OWASP MASVS v2.1.0 (8 categories, 24 controls, including MASVS-PRIVACY;
github.com/OWASP/masvs, release v2.1.0). Two columns in REPORT.pdf, as found
and after fixes: 10 controls failed as found; after fixes,
9 pass, 2 fail, 6 are gaps (a feature the app
does not have, not a coded defect), 4 are not tested. Every
"not tested" row says what it would take.
<!-- masvs-summary:end -->

## Limits

- An Android 11 emulator with root, not a real phone. It was attacked by hand,
  so `npm test` does not repeat it. It covered the app side only
  (`evidence/device/README.md`).
- The APKs carry the Expo template's debug signature, not a store signature.
- Android only; iOS is configured (`app.json`) but not built here.
- `npm audit` shows 3 moderate advisories, all in a dev-only transitive
  dependency (`@expo/fingerprint` to `minimatch`, no fix released);
  nothing reaches the shipped app (evidence/npm-audit.txt).
- Fake, generated Supabase keys and invented people throughout. The test
  stack runs on localhost only, on ports in the 56000s, and the harness stops
  it when done.

## Clean clone test

```
git clone <this repo> fresh && cd fresh
npm install
npm test
npm run report
```
All of the above passed on this machine before writing this README.
