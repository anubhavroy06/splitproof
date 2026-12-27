# Evaluation proposal

No learners have been studied yet. Automated tests show that the software works, not that it teaches.

## Question

After building a counterexample, can learners compare a new pair of fractions and give a valid reason without help?

## What to measure

| Skill | Measure |
| --- | --- |
| Immediate comparison | Choice on an unfamiliar pair |
| Recognizing a reason | Reason chosen from a list |
| Independent creation | A new pair of fractions, made by the learner, that breaks Jo's rule |
| Delayed retention | An unfamiliar pair seven days later, with a written reason |

**Primary outcome:** an unaided correct comparison with a valid written explanation on a new item.

Score each written explanation 0 for invalid, 1 for incomplete, or 2 for a sound argument about size. Two people should score without knowing the group, and the report should include their agreement.

## Steps

1. **Adult usability check.** Ask five to eight consenting adults to finish the activity while thinking aloud. Fix confusing wording.
2. **Permissions.** Before any minor takes part, get the required ethics or school review, guardian permission and student assent.
3. **Pretest.** Use matched items on paper, outside the app, so the main activity stays short.
4. **Comparison.** Randomly assign students, or whole classes where needed, to SplitProof or to worked examples. Give both groups the same time and the same fractions.
5. **Posttest.** Use an alternate form right away and another after seven days. Rotate the forms between groups.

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
- The app does not save responses. A study would need its own approved way to collect them.

## AI labels: tested, failed, switched off

SplitProof has optional feedback on a learner's own explanation. A Cloudflare decision model picks one of five labels, and the learner sees text written in advance. It had to pass a release gate on invented explanations labelled before the model ran. It failed twice, so it is off in the released app.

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

While it is off, "Check my explanation" checks number steps with exact arithmetic on the device and sends nothing.

Before anyone turns it on: write a new held-out set, have two people label it without seeing the model's answers, and pass the same gate.
