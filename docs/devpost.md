# SplitProof: Devpost submission

This file holds the text for each field on the Devpost form.

## Project name

SplitProof: They both got it right. Whose rule breaks?

## Elevator pitch

A right answer can hide a wrong rule. SplitProof lets grades 5 to 7 find the fractions that break it, and shows teachers the thinking behind each answer.

## About the project

## Inspiration

Two students say 3/5 is greater than 2/4. Both are right, and both get the mark.

One saw that 3/5 is more than half. The other just saw bigger numbers. A week later, the second student says 3/7 is greater than 2/4. The mark never showed that anything was wrong.

That is the problem I wanted to work on: **a right answer can hide a rule that breaks later.**

## What it does

**Break the rule.** You meet two players, Mira and Jo, who agree on the first puzzle. You change one number, predict what will happen, and test it. At 3/6 the fractions tie. At 3/7 Jo's rule breaks, and two equal strips show why. Two more faulty rules follow.

**Mystery Player.** A hidden player is using one of four rules. You build fraction pairs, watch the answers, and cross off suspects until you can name the rule.

**Explain and prove it.** You try three new pairs with no hints and say why in your own words. You can check your number steps, ask the AI for feedback, or prove an answer one step at a time.

**Vote as a class.** Students join with a code. The teacher sees more than who got it right. In the sample class, 18 chose the right answer, but only 11 of them gave a valid reason.

Teachers also get a 20-minute lesson plan, a guide to the three rules, and two follow-up sheets.

## How I built it

SplitProof is a React and TypeScript web app on Cloudflare Pages. Whole-number arithmetic decides every comparison, so there are no rounding mistakes. The lesson loads once and then works offline. A small API and a D1 database run the class votes.

The AI has one narrow job. It reads a student's explanation and picks one of a few replies that were written in advance. Two models have to point the same way before it names a method. It never decides the maths or changes a score.

Browser tests cover the lesson in three browser engines, on small screens, by keyboard and offline. A separate checker tests the rules on 4,356 pairs of fractions.

**AI use:** I built this with help from an AI coding agent, which wrote the code, tests and text from my brief.

## Challenges I ran into

**The AI marked good thinking as wrong.** It failed its accuracy test three times, so it stayed off. Each failure had a cause. For example, "just count the tops" is a mistake for some pairs and correct when the bottoms match. After the fixes, it ran once on 201 new explanations. When it named a method it was right 93 times out of 94, and it called none of the 76 sound explanations faulty.

**The answer choices gave themselves away.** The valid reason sounded smarter than the others. Now every choice is true and written in the same style, so only the thinking differs.

## What I learned

- Marking an answer is easy. Finding out how someone got it takes a better question.
- One well-chosen example can teach more than another "try again".
- An AI in a lesson should be able to say "I'm not sure".

## Accomplishments that I'm proud of

- Students find the counterexample themselves. The app doesn't just tell them.
- No accounts, names or tracking, and the lesson is free to use.
- The site says plainly what it can't do yet.

## What's next for SplitProof

**No student has tested it yet, so I can't say it improves learning.** Next, I want to watch five to eight adults use it and fix what confuses them. Then, with permission, I'd compare it with ordinary worked examples in a small study. The test would come a week later: can students get a new pair right *and* explain why?

## Built with

react, typescript, vite, css, html, node.js, cloudflare-pages, cloudflare-workers, cloudflare-d1, workers-ai, sqlite, vitest, playwright, github-actions

## Try it out links

1. https://splitproof.pages.dev/#demo
2. https://splitproof.pages.dev/#mystery
3. https://splitproof.pages.dev/#sample
4. https://github.com/anubhavroy06/splitproof

## Sources

- [IES practice guide: Developing Effective Fractions Instruction for Kindergarten Through 8th Grade](https://ies.ed.gov/ncee/wwc/PracticeGuide/15)
- [Reinhold and colleagues, 2020](https://doi.org/10.3389/feduc.2020.00029) found typical, reverse and no bias among 234 low-achieving sixth graders in Germany.
- [Durkin and Rittle-Johnson, 2012](https://doi.org/10.1016/j.learninstruc.2011.11.001) found that comparing incorrect with correct decimal examples helped 74 fourth and fifth graders learn more.
- [Tsovaltzi and colleagues, 2012](https://www.cs.cmu.edu/~bmclaren/pubs/TsovaltziEtAl-ErrExEffectsOnLearningFractions-IJTEL2012.pdf) found that results for faulty fraction examples varied by grade, with no effect for seventh graders.

These sources informed the design. None of them tested SplitProof.
