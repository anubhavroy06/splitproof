# SplitProof: Devpost submission

This file holds the text for each field on the Devpost form.

## Project name

SplitProof: They both got it right. Whose rule breaks?

## Elevator pitch

A right answer can hide a wrong rule. SplitProof lets grades 5 to 7 find the fractions that break it, and shows teachers the thinking behind each answer.

## About the project

## Inspiration

Two students say 3/5 is greater than 2/4. Both are right, and both get the mark.

One saw that 3/5 is more than half. The other just saw bigger numbers. A week later, the second student says 3/7 is greater than 2/4. The mark never showed the problem.

SplitProof is built to show it: **a right answer can hide a rule that breaks later.**

**The research behind it:** A [2020 study of 234 low-achieving sixth graders](https://doi.org/10.3389/feduc.2020.00029) found three different patterns in how they compare fractions, so one score can't tell a teacher which one a student has. In [another study](https://doi.org/10.1016/j.learninstruc.2011.11.001), 74 fourth and fifth graders learned more about decimals by comparing wrong examples with right ones. SplitProof brings both ideas together: find the rule, then find the example that breaks it.

## What it does

**Break the rule.** You meet two players, Mira and Jo, who agree on the first puzzle. You change one number, predict what will happen, and test it. At 3/6 the fractions tie. At 3/7 Jo's rule breaks, and two equal strips show why. Two more faulty rules follow.

**Mystery Player.** A hidden player is using one of four rules. You build fraction pairs, watch the answers, and cross off suspects until you can name the rule.

**Explain and prove it.** You try three new pairs with no hints and say why in your own words. You can check your number steps, ask the AI for feedback, or prove an answer one step at a time.

**Vote as a class.** Students join with a code. The teacher sees the reasons, not just the score. In the sample class, 18 chose the right answer, but only 11 of them gave a valid reason.

Teachers also get a 20-minute lesson plan, a guide to the three rules, and two follow-up sheets.

**Try it:** [Start the lesson](https://splitproof.pages.dev/#demo) · [Mystery Player](https://splitproof.pages.dev/#mystery) · [Sample class](https://splitproof.pages.dev/#sample) · [Lesson plan](https://splitproof.pages.dev/teacher)

## How I built it

SplitProof is a React and TypeScript web app on Cloudflare Pages. Whole-number arithmetic decides every comparison, so there are no rounding mistakes. The lesson loads once and then works offline. A small API and a D1 database run the class votes.

The AI has one clear job. It reads a student's explanation and picks from replies that were written in advance. Two models have to point the same way before it names a method. Code decides all the maths and every score.

All 92 browser tests pass on the live site. They cover three browser engines, phone-sized screens, keyboard use and offline use. A separate checker confirms the rules on 4,356 pairs of fractions.

**AI use:** I directed the project, and an AI coding agent wrote the code, tests and text from my brief.

## Challenges I ran into

**Making the AI trustworthy.** The AI had to meet fixed accuracy limits, and it stayed off until it did. The first three versions missed, and each miss led to a fix. For example, "just count the tops" is a mistake for some pairs and correct when the bottoms match, so the code now checks the pair first. Then came one run on 201 new explanations written for the test. When the AI named a method, it was right 93 times out of 94. It called none of the 76 sound explanations faulty. Four people who know how children learn fractions then labelled the same explanations, and the AI passed every limit against each person's labels.

**Making the answer choices fair.** The valid reason sounded smarter than the others. Now every choice is true and written in the same style, so only the thinking differs.

## What I learned

- Marking an answer is easy. Finding out how someone got it takes a better question.
- One well-chosen example can do more than another "try again".
- An AI in a lesson should ask a question when it isn't sure.

## Accomplishments that I'm proud of

- Students find the counterexample themselves.
- The AI met every accuracy limit before any student could use it.
- There are no accounts, names or tracking, and the lesson is free to use.

## What's next for SplitProof

**The next step is testing with people.** SplitProof is live and working, and student testing hasn't started yet. The plan has three steps:

1. Watch five to eight adults use it, and fix what confuses them.
2. With permission, compare it with ordinary worked examples in a small student study.
3. One week later, check whether students get a new pair right *and* explain why.

The lesson plan and two matched follow-up sheets are ready for that study.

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
