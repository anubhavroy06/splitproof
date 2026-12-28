# Verification

Checked on 28 December 2026 (India time) with Node 24.22.3 on Linux. The live build is `0cda6e33439d8b7d`, from commit [`943660e`](https://github.com/anubhavroy06/splitproof/commit/943660e2f1812720aa2bfcc35629b84ea2f1ee04). [`/release.json`](https://splitproof.pages.dev/release.json) shows both. Later changes to documents do not alter the build ID.

| Deployment | ID | Build |
| --- | --- | --- |
| Live | `9d5b48dc-ee37-48f2-b012-375a18c906f7` | `0cda6e33439d8b7d` |
| Preview, same files | `28fc5f14-5617-4156-a28c-023b625bbd6c` | `0cda6e33439d8b7d` |
| Before the AI fixes, to roll back to | `70926bfe-443a-4a11-bce9-3cc5d4fb762f` | `e9c3bef986266349` |
| Upgrade before the last display fix | `4a5a67cc-74d3-4b52-adbd-6bdb0da4bf37` | `2734138e5a479b4e` |
| Before the upgrade | `44d21e4b-7062-4ac6-b2f7-1e1857cbaf2a` | `dedfdf8d15135f52` |

## Results

| Check | Local | [GitHub CI](https://github.com/anubhavroy06/splitproof/actions/runs/52192974168) | Preview | Live site |
| --- | --- | --- | --- | --- |
| Types and lint | Pass | Pass | – | – |
| Unit, API and component tests | 322 passed | Pass | – | – |
| Independent check of all four rules | 4,356 pairs | Pass | – | – |
| Browser tests | 89 passed | Pass | 84 passed, 5 failed | 89 passed |
| Published files match the build | – | – | 18 of 18 | 18 of 18 |
| Dependency audit | 0 known issues | Pass | – | – |

The speed figures below were measured on build `2734138e5a479b4e`. The live build has changed little since: one style rule, AI wording and server rules that are switched off.

The five preview failures are the class tests that need a server. Previews have no database, so classes are off there. The same tests passed locally, in CI and on the live site.

The live site has AI feedback switched off. It passed its last [accuracy test](evaluation.md#fourth-evaluation-policy-4), but two qualified people still have to check the labels.

The AI path was also run on Cloudflare in a temporary preview, since deleted. It used 11 fixed sentences and a stand-in for the database. Eight reached a model and three were answered by code. Every reply was the expected one, in 0.1 to 0.6 seconds.

The browser tests cover:

- The main path in Chromium, Firefox and WebKit, and in Chromium with phone touch emulation.
- All three faulty rules, Mystery Player for each hidden rule and its hints, step-by-step proofs, fresh pairs, and challenge links, including broken ones.
- Wrong answers, hints, the guided solution, retries, double clicks and reset.
- A class with one teacher and six learners who vote twice, and the labelled sample class.
- The full lesson with the network off, and with the server failing.
- A keyboard-only run, and automated accessibility checks on the main screens.
- High-contrast mode, reduced motion, and a one-page printed card on A4 and US Letter.
- Layouts from 320 to 1440 pixels, text enlarged to 200%, and slow-loading fonts.
- Security headers, real 404 responses, and no source maps.

## Class load

`scripts/load-test.mjs` ran invented classes on a local copy of this version. Every learner voted twice.

| Learners | Classes at once | Errors |
| --- | --- | --- |
| 5 | 1 | 0 |
| 30 | 1 | 0 |
| 60 | 1 | 0 |
| 30 each | 2 | 0 |

A separate API test ran five classes of 60 at once and kept every vote in its own class. On the live site, only the browser test's class of six has been tried with this version. A class of 30 was last measured on a preview of the first class release. The [architecture notes](architecture.md#load-and-cost) list those timings and the free-plan capacity.

## Speed

One phone-sized lab setup was used: 1.6 Mbit/s, 150 ms delay and a 4× slower processor. This is not user data.

| Measure | Result | Target |
| --- | --- | --- |
| Transferred on first load | 183 kB | 220 kB or less |
| Largest content shown | about 1.1 s | under 2 s |
| Layout shift | 0.001 | under 0.05 |
| Slowest interaction | 64 ms | under 200 ms |

## Problems found and fixed

The [upgrade record](ai-upgrade-plan.md#issue-ledger) lists the problems from this upgrade. These came from the release before it:

- Learners could spot the credited reason from its writing style.
- The evidence card printed on two pages.
- The selected tab was unreadable in high-contrast mode.
- With enlarged text and slow fonts, the Before and After control ran off a phone screen. CI caught this once, and a test now covers it.
- Teacher pages were 22 pixels too wide on small phones.

## Not checked

- No learner or teacher has tried SplitProof. It is not known whether a first-time visitor breaks a rule within 60 seconds.
- No screen reader, physical phone or tablet was used.
- Automated accessibility checks do not prove WCAG conformance.
- The AI test examples and their labels were written by the AI coding agent. No person has checked them.
- No real classroom network was used. A school filter could block the class board.

## Run the checks again

```sh
npm ci
npx playwright install chromium firefox webkit
npm run verify
npm run test:e2e
npm run test:live
```

The live tests start one real class, use one of the ten a visitor may start each day, and end it.
