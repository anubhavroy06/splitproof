# Verification

Checked on 27 December 2026 with Node 24.22.3 on Linux. The release build ID is `dedfdf8d15135f52`, shown in [`/version.json`](https://splitproof.pages.dev/version.json). It was built from commit [`2398292`](https://github.com/anubhavroy06/splitproof/commit/239829215be37f55b5d2745a983b85106d3c1daf). Later changes to documents do not alter the build ID.

## Results

| Check | Local | [GitHub CI](https://github.com/anubhavroy06/splitproof/actions/runs/52160045089) | Live site |
| --- | --- | --- | --- |
| Types and lint | Pass | Pass | – |
| Unit, API and component tests | 185 passed | Pass | – |
| Independent check of all four rules | 4,356 pairs | Pass | – |
| Browser tests | 85 passed | Pass | 85 passed |
| Published files match the build | – | – | 17 of 17 |
| Dependency audit | 0 known issues | Pass | – |
| Secret scan of history and build | 0 findings | Not run | – |

The live site has AI feedback switched off. It failed its [accuracy gate](evaluation.md#ai-labels-tested-failed-switched-off) twice.

The browser tests cover:

- The main path in Chromium, Firefox and WebKit, and in Chromium with phone touch emulation.
- All three faulty rules, Mystery Player for each hidden rule, and challenge links, including broken ones.
- Wrong answers, hints, the guided solution, retries, double clicks and reset.
- A class with one teacher and six learners who vote twice, and the labelled sample class.
- The full lesson with the network off, and with the server failing.
- A keyboard-only run, and automated accessibility checks on the main screens.
- High-contrast mode, reduced motion, and a one-page printed card on A4 and US Letter.
- Layouts from 320 to 1440 pixels, text enlarged to 200%, and slow-loading fonts.
- Security headers, real 404 responses, and no source maps.

## Class load

`scripts/load-test.mjs` ran an invented class of 30 on a preview of an earlier build, and every learner voted twice. There were no errors and every vote was counted. The [architecture notes](architecture.md#load-and-cost) list the timings and the free-plan capacity.

## Speed

One phone-sized lab setup was used: 1.6 Mbit/s, 150 ms delay and a 4× slower processor. This is not user data.

| Measure | Result | Target |
| --- | --- | --- |
| Transferred on first load | 175 kB | 220 kB or less |
| Largest content shown | about 1.0 s | under 2 s |
| Layout shift | 0.001 | under 0.05 |
| Slowest interaction | 72 to 104 ms | under 200 ms |

## Problems found and fixed in this version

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
