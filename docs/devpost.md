# SplitProof

*They both got it right. Can you break one of their rules?*

## Inspiration

Ask which is greater, 3/5 or 2/4. A student can answer 3/5 because it covers more of the whole. Another can answer 3/5 because 3 and 5 are the bigger numbers. Both get the point. Only one has a rule that will still work tomorrow.

Research on fraction comparison describes this kind of whole-number reasoning. I wanted learners to find the problem with the rule themselves.

## What it does

The learner meets two invented players, Mira and Jo, who agree on the first puzzle. Then the learner designs a test. By changing one number and predicting each result, they look for the smallest change that makes the two rules choose opposite sides.

At 3/6, the amounts tie, but Jo's rule still picks a side. At 3/7, the rules choose opposite sides. Two equal-length strips and a number line show why.

The learner then picks an explanation and compares three new pairs with no hints. The evidence card reports right answers and sound reasons as separate counts. It also records hints, retries and guided solutions. A mirror challenge changes the top number, so remembering "7" does not help.

## How I built it

SplitProof is a static React and TypeScript app on Cloudflare. Integer arithmetic decides every comparison. The report is built from committed first attempts, so retries and repeated clicks cannot raise a score.

A separate checker compares all 4,356 pairs of proper fractions with denominators up to 12. Browser tests complete the activity in Chromium, Firefox and WebKit, by keyboard, at phone sizes, and with the network turned off after loading.

## Use of AI

An AI coding agent wrote the code, tests, lesson text and documentation from my project brief, and ran the checks. The app itself does not use AI.

## Challenges

- **Hiding the answer.** The page cannot reveal a result before the learner commits. That includes text for screen readers.
- **Ties.** A tie already defeats Jo's rule, but it is not an opposite choice. The feedback had to credit the first and still invite the second.
- **Fair evidence.** Finding the right test and predicting its result are different skills, so the card reports them separately.

## Accessibility and privacy

The activity works by keyboard and touch, and on narrow screens. Each drawing has a text equivalent. There are no accounts, cookies or analytics. Answers disappear when the page reloads.

## What I don't know yet

No learners have tested SplitProof, so I can't claim that it improves learning. Choosing a listed reason does not prove understanding, and one example does not diagnose a student.

## What's next

First, usability checks with consenting adults. Then, with the right permissions, a small randomized comparison with worked examples. The main measure would be a correct comparison with a valid written reason on a new item, including one a week later.

## Links

- Live demo: added after the first verified release
- Source: https://github.com/anubhavroy06/splitproof

## Sources

- [IES practice guide: Developing Effective Fractions Instruction for Kindergarten Through 8th Grade](https://ies.ed.gov/ncee/wwc/PracticeGuide/15)
- [From Whole Number Bias to Gap Thinking](https://doi.org/10.1007/s10763-026-10734-3) (Fan and colleagues, 2026) studies the strategies that university students use to compare fractions.

These sources informed the design. They did not evaluate this app.
