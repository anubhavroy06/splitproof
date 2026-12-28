# SplitProof

> They both got it right. Can you break one of their rules?

**[Open SplitProof](https://splitproof.pages.dev/#demo)**. It needs no sign-up.

![The lab after a learner changes 3/5 to 3/7. Mira picks 2/4, Jo picks 3/7, and two strips show that 2/4 is greater.](docs/images/split.png)

A right answer can hide a rule that fails later. "Pick the fraction with the bigger numbers" works for 3/5 and 2/4, and then breaks.

In SplitProof, learners in grades 5 to 7 find where it breaks. They change one number, predict the result, and look for the smallest change that makes two rules disagree. Then they explain why and compare three new pairs with no help. The evidence card keeps right answers and valid reasons separate.

| Place | What happens |
| --- | --- |
| [Learn](https://splitproof.pages.dev/#demo) | Break three faulty rules, explain in your own words, and get an evidence card |
| [Mystery Player](https://splitproof.pages.dev/#mystery) | Design pairs that reveal which of four rules a hidden player uses |
| [Class](https://splitproof.pages.dev/#class) | Run a vote and see the reasons behind each answer. The [sample class](https://splitproof.pages.dev/#sample) needs no students. |
| [Fresh pairs](https://splitproof.pages.dev/#practice) | Practice new pairs after the lesson, and prove an answer step by step |
| [Challenge](https://splitproof.pages.dev/#challenge) | Build a pair that breaks a rule and send it to a friend |

For teachers: a [20-minute lesson plan](https://splitproof.pages.dev/teacher), a [guide to the three rules](https://splitproof.pages.dev/rule-guide) and [matched follow-up sheets](https://splitproof.pages.dev/follow-up).

New here? Follow the [one-minute judge guide](docs/judge-guide.md).

## Run it

You need Node 24.15 or later in the 24.x line. The tested version is in `.node-version`.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run verify
npm run test:e2e
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts a development server |
| `npm run verify` | Runs type checks, lint, unit and component tests, and a production build |
| `npm run preview` | Serves the last build with the production headers at `http://127.0.0.1:4173` |
| `npm run test:e2e` | Tests the built site in real browser engines |
| `npm run test:live` | Runs the same browser tests on the public site |
| `npm run deploy` | Reruns every check, then publishes. See [how to update](docs/architecture.md#update). |

## How it works

The app uses React, TypeScript and Vite. The optional class board uses a small API with Cloudflare Pages Functions and D1. The lesson needs neither. Exact integer arithmetic decides every comparison, and the report is built from committed answers. See [architecture](docs/architecture.md) and [test results](docs/verification.md).

## Privacy and cost

Lesson answers stay in page memory and disappear on reload. There are no accounts, cookies, analytics or requests to other companies. If a learner joins a class, their choice, confidence and selected reason are stored without a name until the teacher ends the class. A class closes after 24 hours. The guide's Privacy section gives the details. The web host may process ordinary request details, such as an IP address.

The site runs on a free Cloudflare plan and needs no paid service. Free-plan terms can change.

## Accessibility

The activity works by keyboard and touch, and at 320-pixel width. Each drawing has a text equivalent, and color is never the only signal. The target is WCAG 2.2 AA. Automated checks and emulated phones were used. No one has tested it with a screen reader or on a physical phone yet.

## Limits

- No learners have been studied. The [evaluation proposal](docs/evaluation.md) explains what to test next.
- Picking a reason from a list is weaker evidence than writing one. Nobody scores the words a learner writes.
- The answers are in this public source, so this is practice and not a secure test.
- After the first load, the activity works offline. A first visit needs a connection.

## Sources

- The [IES practice guide on fractions](https://ies.ed.gov/ncee/wwc/PracticeGuide/15) recommends number lines and work on comparing fractions.
- The [evaluation proposal](docs/evaluation.md#what-earlier-research-suggests) summarizes three studies on fraction bias and learning from incorrect examples.
- [From Whole Number Bias to Gap Thinking](https://doi.org/10.1007/s10763-026-10734-3) (Fan and colleagues, 2026) studies the strategies that university students use to compare fractions.

These sources informed the design. They did not test SplitProof.

## AI disclosure

An AI coding agent wrote the code, tests, lesson text and documentation from a detailed brief supplied by the project owner. The app also contains optional AI feedback on written reasons. It failed its accuracy gate three times, then passed a fourth, stricter version. It stays switched off until two qualified people check the test labels, so the running app uses no AI. See [the results](docs/evaluation.md#fourth-evaluation-policy-4) and the [upgrade record](docs/ai-upgrade-plan.md).

## License

No open-source license has been granted for the project code. Bundled fonts and React keep their own licenses, listed in [third-party notices](THIRD_PARTY_NOTICES.md).
