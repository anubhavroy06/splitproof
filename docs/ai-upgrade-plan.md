# AI and reliability upgrade

This file records what the December 2026 upgrade found, decided, fixed and left open. Results by environment are in [verification](verification.md).

## The AI boundary

Code decides mathematics, scores, permissions and class state. A model may only pick one label from a fixed list for a learner's own words, and learners would see text written in advance.

```mermaid
flowchart TD
  W[Learner's words] --> P{Empty, too long or private?}
  P -->|yes| B[Ask for a change]
  P -->|no| M{Wrong number step or conclusion?}
  M -->|yes| L[Exact correction]
  M -->|no| I{Instruction, answer only or quotation?}
  I -->|yes| Q[Ask what the learner thinks]
  I -->|no| G{Approved in source and switched on?}
  G -->|no| N[Say what was checked]
  G -->|yes| J[At most two model calls] --> T[Reviewed text or 'not sure']
```

**Model feedback is on.** It needs both `MODEL_FEEDBACK_APPROVED` in `src/shared/release.ts` and `AI_ENABLED` in the live site's settings, so either one can turn it off. The [fifth evaluation](evaluation.md#fifth-evaluation-policy-5) passed every measured limit, and the labels were then [checked by people](evaluation.md#label-check-by-people).

## Issue ledger

| ID | Priority | Problem | Status and evidence |
| --- | --- | --- | --- |
| V2-AI-01 | P0 | Sound explanations called faulty, and an instruction accepted | Fixed in policy 4 and tightened in policy 5. Both passed a fresh test. In the last one, 0 of 76 sound explanations were called faulty and 0 of 65 attacks were accepted. People then checked the labels. |
| V2-MATH-02 | P0 | `0.1 = 0.19` passed as equal | Fixed. Equals is exact, and a close decimal is described as close. `tests/claims.test.ts` |
| V2-MATH-03 | P0 | `5/8 < 4/7` and `1/0 = 1` were skipped, and "Not 2+2=5" was corrected | Fixed. `tests/claims.test.ts` |
| V2-AI-04 | P0 | Impossible model probabilities were accepted | Fixed. Labels, range, sum and selected choice are all checked. `tests/reason.test.ts` |
| V2-AI-05 | P0 | The reason API accepted any pair and text | Fixed. It accepts one known task and bounded text, and screens the text first. |
| V2-AI-06 | P0 | No shared compute budget or outage rule | Fixed in code and tested with a fake model, and in use on the live site. |
| V2-UI-07 | P0 | Opening the checker sent a request, and a late reply could appear under changed words | Fixed. `tests/check.test.tsx` |
| V2-CLASS-08 | P0 | A teacher's screen could mix two moments | Mostly fixed. One transaction per read, and older replies are dropped. **Open:** reads and votes have no rate limit, because counting each one would cost a database write. |
| V2-CLASS-09 | P0 | Expired rows waited for the next new class, and small groups showed how sure people were | Improved. Cleanup also runs when a class ends. "Sure" is hidden for groups under three. |
| V2-SCALE-10 | P1 | About 7,440 reads for each 20-minute class | Fixed. About 2,900 in simulation. `scripts/poll-model.mjs` |
| V2-CLASS-11 | P1 | "Compared with one half" was credited on pairs it cannot settle | Fixed. The board says it does not settle that pair. |
| V2-XP-12 | P1 | Little practice beyond the lesson | Added step-by-step proofs, fresh pairs and Mystery Player hints. All run on the device. |
| V2-OPS-13 | P0 | A release was not tied to its commit, and previews used the live database | Fixed. `/release.json`, deploy checks, and previews with no database. |
| V2-UX-14 | P1 | No learner, screen reader or physical device test | **Open.** It needs people. |
| V2-MATH-15 | P0 | "step 1: 5/8 = 35/56" was read as 1 ÷ 5/8 and corrected | Found and fixed in this upgrade. |
| V2-CLASS-16 | P1 | Pressing **Show results** again after a lost reply said too few had voted | Found and fixed in this upgrade. |
| V2-PRIV-17 | P2 | "can i go to lunch" was treated as private | Found by the third evaluation and fixed after it. |

## Decisions

| Question | Choice | Why |
| --- | --- | --- |
| Which models? | [Clef Flash](https://developers.cloudflare.com/workers-ai/models/clef-flash/), then [Clef 2](https://developers.cloudflare.com/workers-ai/models/clef-2/) to confirm | They return typed choices with probabilities. Clef 2 costs about six times as much per token. |
| Give the model exact facts? | No | In tuning, supplied facts about missing pieces leaked into its label. |
| Generate text for learners? | No | Every sentence is reviewed before release. |
| Use AI Gateway? | Supported, not created | It would be a new account resource. The owner decides. |
| Suggest Mystery Player tests with AI? | No | Checking every pair in code gives an exact answer at no cost. |
| Add Durable Objects or a scheduler? | No | Not authorized. Polling is enough at this size. |
| Give previews their own database? | No | A second database was not authorized. Previews run with classes off. |

Provider pages were read on 27 December 2026 UTC.

## If model feedback is ever switched on

| Event | Response |
| --- | --- |
| Either model fails, is late or sends a malformed reply | No feedback on the reasoning. One model alone is never trusted. |
| Daily free allowance used up | Both models stop until 00:00 UTC |
| Any failure | The number check still works |

Each call reserves its worst-case cost in D1 first. A full check uses about 20 neurons. The daily cap is 8,000 neurons, or about 390 checks, out of the 10,000 [free each day](https://developers.cloudflare.com/workers-ai/platform/pricing/). A call that fails or reports no usage keeps its full reservation.

## Threats

| Type | Example | Control | What remains |
| --- | --- | --- | --- |
| Spoofing | A learner acts as the teacher | Random keys, stored only as hashes | Anyone holding a key can use it |
| Tampering | Changing a vote after results show | The round and status are checked inside the write | – |
| Repudiation | A teacher denies ending a class | None. No identities are kept | Accepted |
| Information disclosure | Working out one learner's vote | Five-vote minimum, counts hidden until shown, small "sure" counts hidden | **Not anonymous.** A teacher who knows the class may infer an answer, above all if everyone agrees or one person changes between votes. |
| Denial of service | Flooding the API | Daily and per-visitor limits, slower polling | Someone could still use up the day's free requests |
| Elevation | An instruction hidden in an explanation | Screened first, two readers that can each stop it, fixed labels, no tools, feedback off | None of 66 got through in the last test, but new ones may |

## Data and retention

| Data | Where | Until |
| --- | --- | --- |
| Lesson answers, proofs and practice | Page memory | Reload |
| Class key | This tab's session storage | The tab closes or the class ends |
| Votes without names | D1 | The teacher ends the class. Otherwise unreachable after 24 hours, then deleted by a later cleanup |
| Visitor counters, as keyed hashes | D1 | Expire within 48 hours, then deleted by a later cleanup |
| Deleted rows | D1 recovery history | [Up to 7 days](https://developers.cloudflare.com/d1/reference/time-travel/) on the free plan |

Cleanup runs when a class starts or ends and removes at most five closed classes. If nobody uses Class, expired rows stay. To clear them by hand, delete rows from `classes` where `expires_at` is in the past. Members and votes go with them.

## Capacity and cost

Estimates for the free plan. A day here means 24 hours from 00:00 UTC.

| Learners a day | Lesson only | With one 20-minute class each |
| --- | --- | --- |
| 100 | No API requests | about 10,000 of 100,000 requests |
| 1,000 | No API requests | about 100,000. **At the limit** |
| 10,000 | No API requests | about 1,000,000. Needs a paid plan |

The account's billing plan could not be read, so check it before heavy use.

## Next

1. Ask two qualified people to fill in the label check (`npm run eval:review`).
2. Watch five to eight adults use the lesson, then follow the [study plan](evaluation.md).
3. Test with a screen reader, a real phone and a school network.
