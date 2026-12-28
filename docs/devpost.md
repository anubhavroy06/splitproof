# SplitProof

*They both got it right. Can you break one of their rules?*

## Inspiration

Two learners choose 3/5 over 2/4. Only one has a rule that holds up.

The first sees that 3/5 is more than one half. The second sees that 3 and 5 are the bigger numbers. Both get the point. Next week the second learner says 3/7 is more than 2/4, and nobody knows why.

SplitProof is for grades 5 to 7. It lets learners find the broken rule themselves, and lets a teacher see it while the lesson is still going.

## What it does

**Break the rule.** Two invented players, Mira and Jo, agree on the first puzzle. The learner changes one number, predicts the result, and looks for the smallest change that makes the players choose opposite sides. At 3/6 the amounts tie. At 3/7 Jo's rule fails, and two equal-length strips show why. Two more rules follow: counting missing pieces, and picking the smaller bottom number.

**Mystery Player.** A hidden player uses one of four rules. The learner designs pairs, reads the answers, and crosses off suspects. A pair that rules nothing out gets a nudge: "Try a pair where they disagree." It turns fraction practice into designing an experiment.

**Explain it.** Learners compare three new pairs with no hints. On the second one they explain in their own words before any listed reason appears. The evidence card keeps correct answers apart from valid reasons and shows the exact reason chosen.

**Class board.** A teacher starts a vote with a code or QR code. The board splits each answer by reason, such as "18 chose 5/8. 11 selected a valid reason and 7 did not." It suggests one question to discuss, and the class votes again. The sample class shows this with invented data.

**Prove it and practice.** Learners can prove an answer one step at a time, and the app checks each step exactly. After the lesson, fresh pairs target the rule they picked. In Mystery Player, a hint names two suspects to separate before it offers a pair.

There is also a 20-minute lesson plan, a one-page guide to the three rules, and two matched follow-up sheets.

## How I built it

SplitProof is a React and TypeScript app on Cloudflare Pages. Exact integer arithmetic decides every comparison. The lesson is complete after the first load, so it keeps working if the network drops. Only the class board uses a server: Pages Functions and a D1 database.

A separate checker tests all four rules on 4,356 pairs of proper fractions. Browser tests run the lesson in Chromium, Firefox and WebKit, by keyboard, at phone sizes and offline. Simulated classes of up to 60 voted twice with no errors on a local copy.

## Use of AI

An AI coding agent wrote the code, tests, lesson text and documentation from my project brief, and ran the checks.

I also wanted AI feedback on learners' own explanations. The AI could only pick from a fixed list of labels. It could never write to the learner or change a score. It had to pass a test on held-back examples before release, and it failed three times. It told some learners with good reasoning that they were wrong, and it accepted text that only claimed to be an explanation.

Each failure had a cause that could be fixed. Two AI models now have to agree, code rules out mistakes that are impossible for the pair, and either model can stop the feedback. On its latest test of 201 new examples it named the method correctly 93 times out of 94, called none of 76 sound explanations faulty, and accepted none of 65 tricks. AI wrote those test examples and their first labels. Four people who know how children learn fractions then labelled them without seeing the AI's answers, and it passed every limit against each of them. **It is now live.** Learners first get an exact check of their number steps on their own device. Asking the AI is a separate choice, and the page says it can be wrong. No learner has tried it yet.

## Challenges

- **Giveaway wording.** Early on, learners could spot the valid reason from its style alone. Every listed reason now states true facts in a similar style, so only the reasoning differs.
- **Hiding the answer.** Nothing may reveal a result before the learner commits, including text for screen readers and the server's replies.
- **Fair evidence.** Finding the right test and predicting its result are different skills, so the card reports them separately.

## Accessibility and privacy

The app works by keyboard and touch and on narrow screens, and each drawing has a text equivalent. There are no accounts, names, cookies or analytics. Lesson answers stay on the device. Class votes carry no names, results stay hidden until five learners have voted, and every class closes within 24 hours.

## What I don't know yet

**No learner has tested SplitProof**, so I can't claim that it improves learning. Choosing a listed reason does not prove understanding. Nobody has tried it with a screen reader or on a physical phone.

## What's next

First, usability checks with five to eight consenting adults. Then, with the right permissions, a small randomized comparison with worked examples given equal time. The main measure is a correct comparison with a sound written reason on a new item after seven days, scored by two people who don't know the group.

## Links

- Live demo: https://splitproof.pages.dev/#demo
- Mystery Player: https://splitproof.pages.dev/#mystery
- Sample class: https://splitproof.pages.dev/#sample
- Source: https://github.com/anubhavroy06/splitproof

## Sources

- [IES practice guide: Developing Effective Fractions Instruction for Kindergarten Through 8th Grade](https://ies.ed.gov/ncee/wwc/PracticeGuide/15)
- [Reinhold and colleagues, 2020](https://doi.org/10.3389/feduc.2020.00029) found typical, reverse and no bias among 234 low-achieving sixth graders in Germany.
- [Durkin and Rittle-Johnson, 2012](https://doi.org/10.1016/j.learninstruc.2011.11.001) found that comparing incorrect with correct decimal examples helped 74 fourth and fifth graders learn more.
- [Tsovaltzi and colleagues, 2012](https://www.cs.cmu.edu/~bmclaren/pubs/TsovaltziEtAl-ErrExEffectsOnLearningFractions-IJTEL2012.pdf) found that results for faulty fraction examples varied by grade, with no effect for seventh graders.

These sources informed the design. None of them tested SplitProof.
