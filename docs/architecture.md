# Architecture

SplitProof is a static single-page app with a small optional API. The first load holds the whole lesson, so the lesson works with the API, the AI and the database unavailable.

```mermaid
flowchart LR
  UI[Browser: lesson and scoring] -->|optional| C["/api/class/*"]
  UI -.->|switched off| R["/api/reason"]
  UI --> Math[Exact integer arithmetic]
  C --> D[(D1: temporary class votes)]
  R -.-> W[Workers AI decision models]
  R -.-> D
  Host[Cloudflare Pages static files] -->|first load| UI
```

| Folder | Holds |
| --- | --- |
| `src/domain` | Fractions, rules, lesson, Mystery Player and challenge links, with no interface code |
| `src/content` | Every sentence that depends on a rule or an answer |
| `src/ui`, `src/class` | Screens. The class code downloads only when Class opens. |
| `src/shared` | Checks used by both browser and server |
| `server`, `functions` | The API |
| `migrations` | Numbered D1 migrations |

## Contracts

| Function | Returns |
| --- | --- |
| `compare(a, b)` | `left`, `right` or `equal`, from integer cross-products |
| `shortcut(a, b)` | Jo's choice, or `undecided` when both numbers do not favor one side |
| `classifyLab(id, k)` | `agree`, `tie`, `minimal` or `other`. It finds the first reversal by checking each setting in order. |
| `checkTransfer(id, pick, reasonId)` | Whether a choice and reason are both right |
| `applyRule(rule, a, b)` | What one of the four rules answers |
| `parseChallenge(hash)` | A known rule and a pair that breaks it, or `null` |
| `reduce(run, action)` | The next state, or the same object when the action is not allowed |
| `buildReport(run)` | Evidence derived from committed events |

`compare`, `shortcut` and `classifyLab` throw on invalid input. `tests/oracle.mjs` checks all 4,356 fraction pairs with separate arithmetic.

Answers to the three fresh items stay hidden until all three are committed. The answer keys are readable in this public source, so treat the activity as low-stakes practice.

## API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Build ID, and which optional features are on |
| `POST /api/class` | Create a class. Returns a code and a teacher key |
| `POST /api/class/:code/join` | Returns a random learner key |
| `GET /api/class/:code/state` | Pair, round and status. Counts go only to the teacher |
| `POST /api/class/:code/response` | Save or replace one vote |
| `POST /api/class/:code/round` | Teacher: set the pair, show results or vote again |
| `DELETE /api/class/:code` | Teacher: end the class and delete its rows |
| `POST /api/reason` | Optional reasoning feedback. Off in this release |

Keys travel in a header, never in an address, and D1 stores only their SHA-256 hashes. Each read describes a single moment, and a screen ignores any reply older than the one it shows. Repeating a teacher action whose reply was lost has no second effect.

The server sends no breakdown until the teacher shows results and at least five learners have voted. Bodies over 2 kB, unknown fields and writes from other sites are refused.

| Limit | Value |
| --- | --- |
| New classes | 200 a day, and 10 a day per visitor |
| Joining | 100 tries a minute per visitor, 60 learners per class |
| Reason checks | 10 a minute and 60 a day per visitor |
| AI compute | 8,000 neurons a day, reserved before each call |

A visitor is counted by a keyed hash of the IP address and the date, so the same visitor gets a different hash each day. The address itself is not stored.

Closed classes and finished counters are deleted when somebody next starts or ends a class, a limited number at a time. Until then their rows stay in D1, but nobody can open the class. D1's recovery history can hold deleted rows for up to 7 more days.

## Data and threats

There are no accounts, cookies or analytics. Lesson answers live in page memory until reload. The optional class board stores votes in D1 without names, and closes every class after 24 hours.

| Risk | Control |
| --- | --- |
| Injected script or content | React text rendering, no raw HTML, and a CSP that allows only same-origin files |
| Crafted links | Hash names are matched against a fixed list. A class link may hold only a six-character code. A challenge link may hold only a known rule and two fractions that break it. |
| Reading another class | Every query is tied to a class code and a hashed key. Tests cover other classes, learners acting as teachers, and expired codes. |
| Vote flooding | Atomic counters in D1 are checked before any work starts |
| Clickjacking | `frame-ancestors 'none'` |
| Dependency compromise | Exact versions, a lockfile, `npm audit` in CI, and actions pinned to commit SHAs |
| Host monitoring | Cloudflare adds a network-error reporting header. A browser that supports it may report failed connections to Cloudflare. |
| Leaked deployment credentials | CI has read-only access and no deployment secrets |

## Hosting

The site runs on Cloudflare Pages by direct upload. `public/_headers` sets the headers, and `public/404.html` makes missing paths return 404.

The Cloudflare account had no `workers.dev` address, and creating one changes the whole account. That is why the site uses Pages and Pages Functions. `_routes.json` sends only `/api/*` to a Function, so static visits do not use the Functions quota.

`wrangler.jsonc` lists the D1 database and the two feature switches. The database ID is not a secret. `HASH_SECRET` is stored in Cloudflare and never in this repository.

`scripts/build-id.mjs` hashes every file that can change the published bytes. The ID appears in `/version.json` and on the guide page. `/release.json` adds the commit, database schema, AI policy and evaluation fingerprint. Documentation changes do not alter it.

### Update

1. Commit the change and wait for CI to pass.
2. Set `CLOUDFLARE_ACCOUNT_ID` and sign in with `npx wrangler login`, or set a Pages edit token in your shell.
3. If `migrations` has a new file, run `npx wrangler d1 migrations apply splitproof --remote`. Keep changes additive so an older release still works.
4. Run `npm run deploy`. It reruns every check, then uploads `dist`.
5. Run `npm run test:live`. It stops if the live build does not match your source.

There is no automatic deployment, so pushing to GitHub does not change the site.

Previews have no database and no classes, so they cannot touch live votes. Class changes are tested on a local database first.

### Turn features off

In the Pages project settings, set `CLASS_ENABLED` or `AI_ENABLED` to `false` for Production, then redeploy the current version. No rebuild is needed. The lesson, Mystery Player and sample class keep working. `AI_ENABLED` alone cannot turn model feedback on. The source must also approve it, after the [AI gate](evaluation.md#fourth-evaluation-policy-4) is complete.

### Roll back

In the Cloudflare dashboard, open the `splitproof` Pages project, choose an earlier production deployment, and select **Rollback to this deployment**. Then check `/version.json`.

Direct API upload works too, and is how the first release was published. Upload the files listed in the build, register their hashes, then create a production deployment with `_headers` and the file manifest.

## Load and cost

A cold visit makes 6 requests and transfers about 175 kB. The page and its scripts, styles and fonts are static, so visits to the lesson do not run a Function.

One class of 30 that votes twice was measured on a preview of the first class release, with no errors and every vote counted:

| Measure | Result |
| --- | --- |
| Joining, 95th percentile | 300 ms |
| Voting, 95th percentile | 146 ms |
| Checking the class, 95th percentile | 154 ms |

A teacher waiting for votes checks every 5 seconds, or 20 seconds once results show. A waiting learner checks every 12 seconds. Each wait is up to a quarter longer at random. Checking stops while a learner is answering or the tab is hidden, and slows after errors. `node scripts/poll-model.mjs` simulates a class of 30: at most about 2,900 checks in 20 minutes, down from 7,440.

| Free allowance a day | Use by one 20-minute class of 30 | Classes a day |
| --- | --- | --- |
| 100,000 Functions requests | about 3,000 | **about 33** |
| 100,000 D1 rows written | under 430 | over 230 |

Functions requests are the first limit to run out, so plan for about 33 full classes a day. If the allowance runs out, the class board stops until the next day. The static lesson is not counted against it.

These figures use the [Pages Functions](https://developers.cloudflare.com/pages/functions/pricing/) and [D1](https://developers.cloudflare.com/d1/platform/pricing/) free-plan limits on 27 December 2026. Limits and prices can change. The account's billing plan could not be read, so check it before heavy use.
