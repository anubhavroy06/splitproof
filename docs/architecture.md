# Architecture

SplitProof is a static single-page app. Everything it needs is in the first load.

```mermaid
flowchart LR
  Learner -->|choices| UI[React screens]
  UI -->|action| Reducer[lesson.ts reducer]
  Reducer -->|calls| Math[fractions.ts and scoring.ts]
  Reducer -->|appends| Events[Committed events in memory]
  Events -->|buildReport| UI
  Host[Cloudflare Pages static files] -->|first load only| UI
```

## Contracts

| Function | Returns |
| --- | --- |
| `compare(a, b)` | `left`, `right` or `equal`, from integer cross-products |
| `shortcut(a, b)` | Jo's choice, or `undecided` when both numbers do not favor one side |
| `classifyLab(id, k)` | `agree`, `tie`, `minimal` or `other`. It finds the first reversal by checking each setting in order. |
| `checkTransfer(id, pick, reasonId)` | Whether a choice and reason are both right |
| `reduce(run, action)` | The next state, or the same object when the action is not allowed |
| `buildReport(run)` | Evidence derived from committed events |

`compare`, `shortcut` and `classifyLab` throw on invalid input. `tests/oracle.mjs` checks all 4,356 fraction pairs with separate arithmetic.

Answers to the three fresh items stay hidden until all three are committed. The answer keys are readable in this public source, so treat the activity as low-stakes practice.

## Data and threats

There are no accounts, cookies or analytics. Lesson answers live in page memory until reload. The optional class board stores votes in D1 without names, and closes every class after 24 hours.

| Risk | Control |
| --- | --- |
| Injected script or content | React text rendering, no raw HTML, and a CSP that allows only same-origin files |
| Crafted links | Hash names are matched against a fixed list. No other link data is read. |
| Clickjacking | `frame-ancestors 'none'` |
| Dependency compromise | Exact versions, a lockfile, `npm audit` in CI, and actions pinned to commit SHAs |
| Host monitoring | Cloudflare adds a network-error reporting header. A browser that supports it may report failed connections to Cloudflare. |
| Leaked deployment credentials | CI has read-only access and no deployment secrets |

## Hosting

The site runs on Cloudflare Pages by direct upload. `public/_headers` sets the headers, and `public/404.html` makes missing paths return 404.

The Cloudflare account had no `workers.dev` address, and creating one changes the whole account. That is why the site uses Pages. `wrangler.jsonc` describes the equivalent Workers static-assets setup and is checked by a dry run in CI. It is not deployed.

`scripts/build-id.mjs` hashes every file that can change the published bytes. The ID appears in `/version.json` and on the guide page. Documentation changes do not alter it.

### Update

1. Commit the change and wait for CI to pass.
2. Set `CLOUDFLARE_ACCOUNT_ID` and sign in with `npx wrangler login`, or set a Pages edit token in your shell.
3. Run `npm run deploy`. It reruns every check, then uploads `dist`.
4. Run `npm run test:live`. It stops if the live build does not match your source.

There is no automatic deployment, so pushing to GitHub does not change the site.

### Roll back

In the Cloudflare dashboard, open the `splitproof` Pages project, choose an earlier production deployment, and select **Rollback to this deployment**. Then check `/version.json`.

Direct API upload works too, and is how the first release was published. Upload the files listed in the build, register their hashes, then create a production deployment with `_headers` and the file manifest.

## Load and cost

A cold visit makes 7 static requests and transfers about 160 kB. The deployed files total about 360 kB.

| Cold sessions | Static requests | Transfer |
| --- | --- | --- |
| 10 | 70 | 1.6 MB |
| 100 | 700 | 16 MB |
| 1,000 | 7,000 | 160 MB |
| 10,000 | 70,000 | 1.6 GB |

These are estimates from one measured load. No Functions run, so visits do not use the Workers request quota. Direct uploads do not use Pages build minutes.

On 27 December 2026, the [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) for the free plan were 20,000 files per site and 25 MiB per file. Limits and prices can change.
