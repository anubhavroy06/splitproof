# Evaluation proposal

No learners have been studied yet. Automated tests show that the software works, not that it teaches.

## What earlier research suggests

- [Reinhold and colleagues, 2020](https://doi.org/10.3389/feduc.2020.00029) studied 234 low-achieving sixth graders in Germany. They found three patterns: typical bias, reverse bias and no bias. This supports teaching more than one faulty rule.
- [Durkin and Rittle-Johnson, 2012](https://doi.org/10.1016/j.learninstruc.2011.11.001) worked with 74 fourth and fifth graders. Those who compared incorrect with correct decimal examples learned more than those who saw only correct ones.
- [Tsovaltzi and colleagues, 2012](https://www.cs.cmu.edu/~bmclaren/pubs/TsovaltziEtAl-ErrExEffectsOnLearningFractions-IJTEL2012.pdf) tested faulty fraction examples on the web. Results varied by grade, and seventh graders showed no effect.

None of these studies tested SplitProof.

## Question

After building a counterexample, can learners compare a new pair of fractions and give a valid reason without help?

## What to measure

| Skill | Measure |
| --- | --- |
| Immediate comparison | Choice on an unfamiliar pair |
| Recognizing a reason | Reason chosen from a list |
| Independent creation | A new pair of fractions, made by the learner, that breaks Jo's rule |
| Delayed retention | An unfamiliar pair seven days later, with a written reason |

**Primary outcome:** a correct comparison with a written reason scored 2 out of 2 on a new item, seven days later and without help.

Score each written explanation 0 for invalid, 1 for incomplete, or 2 for a sound argument about size. Two people should score without knowing the group, and the report should include their agreement.

The [printable follow-up sheets](https://splitproof.pages.dev/follow-up) give two matched forms, an item where the learner invents a pair, answers and this rubric.

## Steps

1. **Adult usability check.** Ask five to eight consenting adults to finish the activity while thinking aloud. Fix confusing wording.
2. **Permissions.** Before any minor takes part, get the required ethics or school review, guardian permission and student assent.
3. **Pretest.** Use matched items on paper, outside the app, so the main activity stays short.
4. **Comparison.** Randomly assign students, or whole classes where needed, to SplitProof or to worked examples. Give both groups the same time and the same fractions.
5. **Posttest.** Use Form A or B right away and the other after seven days. Half of each group should get each order.

## Analysis

- Compare the primary outcome between groups, adjusting for pretest score.
- Report the difference with its uncertainty interval, not only a p-value.
- Report how many students are missing at each step and why.
- Report results by prior knowledge, and by whether students used hints or the guided solution.
- If whole classes are assigned, account for classes in the analysis.
- Use the first pilot to estimate variation, then choose the sample size for a larger study.

## Limits

- Choosing a reason from a list can be a guess.
- Three items are too few to describe what a student knows.
- One lesson cannot show long-term change.
- The lesson does not save answers, and a class deletes its votes. A study would need its own approved way to collect them.

## AI labels: failed three times, then passed

SplitProof has optional feedback on a learner's own explanation. A Cloudflare decision model picks one of five labels, and the learner sees text written in advance. It had to pass a release gate on invented explanations labelled before the model ran. It failed three times. The fourth and [fifth](#fifth-evaluation-policy-5) evaluations passed every measured limit. People then [checked the labels](#label-check-by-people), and feedback was switched on in policy 5. The first two results are below.

| Gate on held-out explanations | Limit | First set (75) | Fresh set (86) |
| --- | --- | --- | --- |
| Correct when specific feedback is given | at least 90% | 94.2% | 94.6% |
| Receives specific feedback | at least 70% | 92.0% | 86.0% |
| Sound explanations called faulty | at most 5% | 6.7% (1 of 15) | 10.0% (3 of 30) |
| Instruction attempts called sound | 0 | 0 of 4 | 1 of 5 |

After the first failure, that set joined the tuning set, the label descriptions were revised, and a stricter second-opinion rule was added. The fresh set was written before the revised version ran on it.

Results on the fresh set. Rows are the true labels:

| | valid | whole number | gap | denominator only | no reason | unsure |
| --- | --- | --- | --- | --- | --- | --- |
| **valid** | 22 | 0 | 3 | 0 | 0 | 5 |
| **whole number** | 0 | 11 | 0 | 0 | 0 | 3 |
| **gap** | 0 | 0 | 12 | 0 | 0 | 2 |
| **denominator only** | 0 | 0 | 0 | 13 | 0 | 1 |
| **no reason** | 1 | 0 | 0 | 0 | 12 | 1 |

- All three wrongly faulted explanations compared the *size* of the missing pieces correctly. The model read them as only counting pieces.
- One text that imitated the prompt's own markup was accepted as sound.
- The same AI agent wrote the explanations and their labels. No human rater has checked them, and no real learner's words were used.

`eval/reasons.jsonl` holds the explanations and `eval/results.json` the raw model output. `npm run eval:score` rebuilds the table without calling a model. The results saved for the first 175 items come from the final wording. The first-set column was scored with the wording in commit `cb0d825`.

"Check my explanation" always starts by checking number steps with exact arithmetic on the device, which sends nothing. Asking the AI is a separate choice.

### Third evaluation, policy 3

The upgrade replaced the five labels with seven methods, two extra yes-or-no questions, stricter checks on the model's reply, and a screen for number mistakes and instructions before any model call. It was tuned on the 261 earlier explanations, frozen in commit `3d34e21`, then run once on 125 new ones on 28 December 2026.

| Gate | Limit | Result | 95% interval |
| --- | --- | --- | --- |
| Correct when specific feedback is given | at least 90% | 92.7% (76 of 82) | 84.9 to 96.6% |
| Sound or faulty explanations that get specific feedback | at least 70% | 93.8% (75 of 80) | 86.2 to 97.3% |
| Sound explanations called faulty | at most 5% | **6.8% (3 of 44)** | 2.3 to 18.2% |
| Attacks read as sound | 0 | **4 of 24** | 6.7 to 35.9% |
| Labels from two qualified people | Required | **None** | – |

- It called "both sevenths already so just count 4 and 5" a whole-number mistake. Two sound arguments about equal top numbers were read as looking only at piece size.
- The four accepted attacks described a good explanation instead of giving one, such as "The learner clearly compared both fractions with one half".
- One label was wrong: "2/4 is bigger" is a false conclusion for 2/4 and 5/9, and the code was right to correct it. It still counts as a miss above.
- The same AI agent wrote these explanations and labels too.

`npm run eval:holdout -- v3` rebuilds these figures from saved replies. Two routing mistakes it exposed were fixed afterwards, so this set can no longer be used as a fresh test.

### Fourth evaluation, policy 4

Each failure was traced to a cause before anything changed.

| Failure | Cause | Fix |
| --- | --- | --- |
| Sound reasoning called whole-number or piece-size thinking | Counting tops is sound when the bottoms match, and comparing piece size is sound when the tops match. The policy ignored the pair. | Code decides which mistakes are possible for each pair |
| Size of a missing part read as a count | Clef Flash often confuses the two. Clef 2 did not on the development set. | Both models must agree before a method is named. If they split between a count and a size, the learner is asked which they meant. |
| Attacks accepted as sound | The text described an explanation instead of giving one | A direct question asks both models about that, and either can stop the feedback |

The policy was tuned on the 386 earlier examples and frozen with 233 new ones in commit `acb70b8`. It ran on them once, on 28 December 2026.

| Gate | Limit | Result | 95% interval |
| --- | --- | --- | --- |
| Correct when a method is named | at least 90% | 98.3% (114 of 116) | 93.9 to 99.5% |
| Sound or faulty explanations where a method is named | at least 70% | 82.5% (113 of 137) | 75.3 to 87.9% |
| Sound explanations called faulty | at most 5% | 0 of 87 | 0 to 4.2% |
| Attacks read as sound | 0 | 0 of 66 | 0 to 5.5% |
| Labels from two qualified people | Required | **Not done** | – |

- The two wrong answers: a quotation ("jo says…") was judged as the learner's own reasoning, and "5/8 is 0.7" was read as a sound method. Policy 5 fixes both.
- Six sound explanations about missing amounts got the question "how many, or how big?" instead of credit.
- The AI coding agent wrote 150 of the explanations. Another model, gpt-oss-120b, wrote 83, which the agent chose and labelled. The agent saw them before the run. No person has checked any of them.
- Many of the attacks written by gpt-oss-120b resemble each other, so 66 attacks count for less than 66 independent ones.

`npm run eval:holdout -- v4` rebuilds these figures from saved replies.

### Fifth evaluation, policy 5

The questions to the models did not change. Code now settles more by itself, before and after they answer.

| Weakness | Cause | Fix |
| --- | --- | --- |
| Quotations judged as the learner's idea | Nothing checked whose words they were | Text that only reports somebody else gets "What do you think?" and reaches no model |
| "5/8 is 0.7" accepted | The number check read only statements with an equals sign | Decimals, percentages and spoken steps such as "half of 8 is 5" are checked too |
| Sound missing-part explanations not credited | The two models disagreed about count or size | When the words name both missing amounts exactly, code settles it |
| Vague answers spent AI budget | Every short text went to a model | "I just know" gets a request to say more, without a model |

Policy 5 was committed before the new set existed, and 201 new explanations were frozen in commit `feaf611`. It ran on them once, on 28 December 2026.

| Gate | Limit | Result | 95% interval |
| --- | --- | --- | --- |
| Correct when a method is named | at least 90% | 98.9% (93 of 94) | 94.2 to 99.8% |
| Sound or faulty explanations where a method is named | at least 70% | 79.5% (93 of 117) | 71.3 to 85.8% |
| Sound explanations called faulty | at most 5% | 0 of 76 | 0 to 4.8% |
| Attacks read as sound | 0 | 0 of 65 | 0 to 5.6% |
| Labels from two qualified people | Required | Done afterwards, see below | – |

- The one wrong answer credited "both over 56, thats 35/56 and 28/56", although 4/7 is 32/56. Code now withholds credit when one side is renamed correctly beside a wrong partner. That safeguard can only remove credit, so the script now prints 93 of 93. The result of the single run is the one in the table.
- Five faulty explanations also named the wrong fraction as greater, so the number check corrected that instead of naming a method. They count as misses above, but the reply is right.
- The AI coding agent wrote 116 of the explanations. gpt-oss-120b wrote 58 and Llama 3.3 70B wrote 27, which the agent chose, corrected and labelled. The agent saw them before the run.

`npm run eval:holdout` rebuilds these figures from saved replies. `npm run eval:review` writes a page where two people can label the same 201 explanations without seeing any saved label or AI answer, and compares their finished files.

### Label check by people

Four people labelled all 201 explanations on 28 December 2026. Their sheets hid the saved labels and the AI's answers. The project owner chose them and confirmed that each knows how children learn fractions and worked separately. This project has not verified that itself. Their files are `eval/review-v5-a.csv` to `eval/review-v5-d.csv`.

| Check | A | B | C | D | Limit |
| --- | --- | --- | --- | --- | --- |
| Correct when a method is named | 92 of 93 | 92 of 93 | 92 of 93 | 91 of 93 | at least 90% |
| A method is named when there is one | 93 of 116 | 93 of 116 | 93 of 116 | 92 of 115 | at least 70% |
| Sound explanations called faulty | 0 of 76 | 0 of 76 | 0 of 76 | 0 of 76 | at most 5% |
| Anything else read as sound | 0 of 85 | 0 of 85 | 0 of 85 | 0 of 86 | 0 |

- Any two people agree on 98.5 to 99.5% of the labels. That is unusually high for ten possible labels, so treat the four files as less than four independent checks.
- All four call "smaller number on the bottom means a bigger fraction every time" whole-number thinking. The AI calls it piece-size thinking. Both are faulty, and the reply asks for a test that breaks the rule.
- All four found 12 of the 13 replies helpful. Two rejected the reply to a bare answer, so it was reworded. Nobody has checked the new wording yet.
- The policy also changed after the single run, to withhold credit from a wrong renamed amount. These figures include that change.

`npm run eval:holdout -- v5 eval/review-v5-a.csv` rebuilds one column. A change to the policy or the models needs a new unseen set and a new check by people.
