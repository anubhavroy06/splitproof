# Verification

Checked on 27 December 2026 with Node 24.22.3 on Linux. The release build ID is `67b5b960d6663b7f`, shown in [`/version.json`](https://splitproof.pages.dev/version.json).

## Results

| Check | Local | GitHub CI | Live site |
| --- | --- | --- | --- |
| Clean install from a fresh clone | Pass | Pass | – |
| Types and lint | Pass | Pass | – |
| Unit, reducer and component tests | 34 passed | Pass | – |
| Independent fraction oracle | 4,356 pairs | Pass | – |
| Browser tests | 27 passed | Pass | 27 passed |
| Published files match the build | – | – | 14 of 14 |
| Dependency audit | 0 known issues | Pass | – |
| Secret scan of history and build | 0 findings | Not run | – |

The browser tests cover:

- The main path in Chromium, Firefox and WebKit, and in Chromium with phone touch emulation.
- Wrong answers, hints, the guided solution, retries, double clicks and the mirror challenge.
- Direct links, refresh, print view, reset, and a second tab.
- A keyboard-only run, and automated accessibility checks on each main screen.
- The full activity with the network turned off after loading.
- Layouts at 1440×900, 768×1024, 390×844, 320×640, 844×390 and 720×450, and text enlarged to 200%.
- Security headers, real 404 responses, and no source maps.

A phone-sized load on a simulated slow connection (1.6 Mbit/s, 150 ms delay, 4× slower processor) transferred 159 kB and showed the puzzle in 1.2 seconds. This is one lab measurement, not user data.

## Problems found and fixed

- Fractions covered part of their radio buttons.
- A fade-in briefly lowered text contrast. The motion no longer changes opacity.
- The number choices were narrower than 44 pixels on small screens.
- The test table overflowed the page with enlarged text. It now scrolls inside its own region.
- Printed fractions had no bar, because browsers leave out backgrounds when printing.
- Two tests acted before the page or its fonts had finished loading.

## Not checked

- No screen reader, physical phone or tablet was used.
- No learners or teachers have tried the activity.
- Automated accessibility checks do not prove WCAG conformance.

## Run the checks again

```sh
npm ci
npx playwright install chromium firefox webkit
npm run verify
npm run test:e2e
npm run test:live
```
