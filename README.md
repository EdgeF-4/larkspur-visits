# Larkspur Visits: mobile security assessment

Own demo project. Invented company and people. Not client work.

A small home-care visit app (Expo + TypeScript + Supabase) with twelve planted
security flaws, assessed against OWASP MASVS v2.1.0, fixed, and retested.
Target is this demo app only, run on localhost. This sample is about a mobile
app; for a web app find/fix/retest demo, see `../supa-demo` (a separate,
unrelated set of flaws).

The report a client would read: **[report/REPORT.pdf](report/REPORT.pdf)**
(9 pages) and the one-page **[report/WRITEUP.pdf](report/WRITEUP.pdf)**.

## What is here

- `app/`, `src/` &mdash; the Expo Router app (sign in, visit list, visit notes
  with a photo, paid-plan unlock, a `larkspur://visit/<id>` deep link).
- `supabase/` &mdash; the Postgres schema, row level security policies, and
  two edge functions, as migrations.
- Two tags: `vulnerable` (the app as first built, twelve flaws live) and
  `fixed` (each flaw fixed in its own commit named `Fix F-xx: ...`).
- `scripts/` &mdash; the test harness: `attack.mjs` (tries each flaw and
  prints OPEN/CLOSED with the real request and response), `normal.mjs` (ten
  ordinary user journeys, must pass on both tags), `retest.mjs` (runs both of
  the above on both tags, builds the Android bundle and manifest, exports
  screenshots, and fails if a result does not match what the report says).
- `evidence/` &mdash; the raw, dated output of every run above.
- `report/` &mdash; `REPORT.html`/`.pdf` (the full report), `WRITEUP.html`/
  `.pdf` (the one-page summary), `findings.mjs`/`masvs.mjs` (the report's
  data), `diffs/` (the git diff of each fix).
- `cover.png` &mdash; 1600x1200 before/after summary with a phone screen.

## Run it in 3 commands

```
npm install
npm test          # attack + normal use on both tags, plus unit tests; ~2 minutes
npm run report     # rebuilds report/REPORT.pdf, WRITEUP.pdf and cover.png from evidence/
```

`npm test` starts a local Supabase stack (Docker) on ports in the 56000s,
twice (once per tag), seeds invented data, builds the real Android artifact
with `npx expo export`/`npx expo prebuild`, runs the attack and normal-use
scripts against both, and stops the stack when done. It exits non-zero if any
result does not match this report. Other commands: `npm run attack` /
`npm run normal` (against the current working tree), `npm run screens`
(phone screenshots), `npm run unit`, `npm start` (Expo dev server).

No APK is installed on a device or emulator anywhere in this repo: the
Android SDK download host is blocked in this environment (see Limits).

## What was found (see REPORT.pdf for reproduction, fix, and retest)

| # | Severity | CVSS 3.1 | Finding |
|---|---|---|---|
| F-01 | Critical | 9.8 | Master database key (service role) readable in the Android bundle |
| F-06 | High | 8.2 | Invite codes: six digits, client-side `Math.random`, no try limit |
| F-03 | High | 7.5 | Visit photos in a public storage bucket, listable and writable cross-agency |
| F-04 | High | 7.5 | Timesheet export trusts a user id from the request body |
| F-02 | High | 7.5 | Door codes and emergency contacts: no row level security at all |
| F-05 | High | 7.1 | Clients, visits and notes readable (and visits writable) across agencies |
| F-16 | Medium | 6.8 | `usesCleartextTraffic` left on in the generated Android manifest |
| F-12 | Medium | 6.5 | A manager can set their own agency's plan column to `pro` |
| F-08 | Medium | 6.1 | Session token in plain `AsyncStorage` instead of `expo-secure-store` |
| F-09 | Medium | 5.4 | A deep link can complete a visit and open an arbitrary outside URL |
| F-11 | Medium | 4.6 | Access tokens, door codes and health notes written to the device log |
| F-17 | Low | 2.0 | Android auto-backup on; unused RECORD_AUDIO/SYSTEM_ALERT_WINDOW/storage permissions |

All twelve: **OPEN** on `vulnerable`, **CLOSED** on `fixed`, measured by
`npm run retest` (evidence/attack-vulnerable.txt, evidence/attack-fixed.txt,
evidence/retest-summary.txt). Ten ordinary user journeys pass on both tags
(evidence/normal-vulnerable.txt, evidence/normal-fixed.txt). Also checked and
found fine, same method: the anon key being in the bundle (by design), a
user's narrowed self-edit grant, the exported main activity, and the
`Math.random` in retry jitter &mdash; see REPORT.pdf, "Checked and found
fine."

Invite-guess speed measured on this machine: ~600 requests/second against the
unlimited `vulnerable` endpoint (evidence/attack-vulnerable.txt); the fixed
version refuses after 5 tries per 15 minutes per account
(evidence/attack-fixed.txt).

CVSS 3.1 base scores are computed with `ae-cvss-calculator`
(scripts/lib/cvss.mjs), not estimated by hand.

## MASVS coverage

OWASP MASVS v2.1.0 (8 categories, 24 controls, including MASVS-PRIVACY;
github.com/OWASP/masvs, release v2.1.0). Full table in REPORT.pdf: 4 pass, 5
fail (all five tied to a finding above, all fixed and retested closed on
`fixed`), 15 not tested. Every "not tested" row says why and what it would
need (mostly: an installed APK on a device/emulator, which this environment
cannot do &mdash; see Limits).

## Not tested (full list and reasons in REPORT.pdf)

Resilience (MASVS-RESILIENCE-1 to 4), on-device certificate pinning, platform
version gating, update enforcement, iOS, local authentication, data export or
deletion, a privacy/consent screen, a native (Gradle) dependency scan, load
testing, and Supabase's own platform code. None of these are scored; each is
named with what it would need.

## Limits

- The Android SDK host (dl.google.com) and mas.owasp.org are blocked in this
  environment: no APK was built, signed, or run on a device or emulator. All
  Android analysis is static (the exported Hermes bundle and the generated
  `AndroidManifest.xml` from `expo prebuild`).
- Android only; iOS is configured (`app.json`) but not built here.
- `npm audit` shows 3 moderate advisories, all in a dev-only transitive
  dependency (`@expo/fingerprint` &rarr; `minimatch`, no fix released);
  nothing reaches the shipped app (evidence/npm-audit.txt).
- Fake, generated Supabase keys and invented people throughout; this machine
  is shared, so the test stack runs on localhost only, in the 56000 port
  range, and is stopped by the harness itself when done.

## Clean clone test

```
git clone <this repo> fresh && cd fresh
npm install
npm test
npm run report
```
All of the above passed on this machine before writing this README.
