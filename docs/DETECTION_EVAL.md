# Detection evaluation

Measured on 8 December 2026 with `npx vitest run test/detection-eval.test.ts`.
Raw output: [detection-eval.json](detection-eval.json) (regenerate with `EVAL_WRITE=1`).

## What was measured

- **Corpus:** [154 synthetic comments](../test/fixtures/detection-corpus.json), all written on
  Tuesday 24 November 2026. No customer data.
  - 73 promises, 64 non-promises, and 17 ambiguous comments.
  - Ambiguous comments are listed but not scored. They include hedges, conditionals, "I should" and "I plan to".
- **Coverage:**
  - Questions, reported speech, conditionals and negation.
  - Absence notes, already-done statements and status lines.
  - `@mentions` (as ADF mention nodes), code blocks and inline code.
  - More than 25 ways of writing a date: weekday, "next Friday", "Dec 3", "the 15th", ISO, EOD/COB, "in 3 business days", "within 48 hours", "end of Q1", "mid-December" and others.
- **Pipeline:** each comment is turned into an ADF document. It then goes through the same
  `adfToBlocks` → `detectPromises` path that the Forge triggers use.
- **Scoring:**
  - A comment counts as detected when at least one promise is returned.
  - Owner and due day are checked on the first returned promise.
  - `due: "any"` means only that a date was found.
- **Hold-out set:** [26 comments](../test/fixtures/detection-holdout.json), written after the
  fixes below and scored once without further tuning.

## Results

| Set | Precision | Recall | Owner accuracy | Due-day accuracy |
| --- | --- | --- | --- | --- |
| Main corpus, before fixes | 0.986 (73 TP, 1 FP) | 1.000 (0 FN) | 73 / 73 | 69 / 73 |
| Main corpus, after fixes | 1.000 (73 TP, 0 FP) | 1.000 (0 FN) | 73 / 73 | 73 / 73 |
| Hold-out, after fixes | 1.000 (12 TP, 0 FP) | 0.857 (2 FN) | 12 / 12 | 12 / 12 |

**Read this with care.** The main corpus was written by someone who had read the
detector's code, so its perfect score after fixes partly reflects that. The
hold-out set is the more honest signal. Both sets are small and synthetic, and neither
measures accuracy on real team comments.

## Every miss

Main corpus, before fixes:

| Comment | Expected | Detector returned | Cause |
| --- | --- | --- | --- |
| I'll miss standup tomorrow. | not a promise | promise, due 2026-11-25 | "miss" was not treated as a non-action |
| I'll upload the recordings by COB Thursday. | due 2026-11-26 | due 2026-11-24 | "COB" matched today and ignored the named weekday (a wrong date, not just a missing one) |
| I'll approve the invoice within 48 hours. | due 2026-11-26 | no date | hours were not parsed |
| I'll file the ticket by noon. | due 2026-11-24 | no date | "by noon" was not parsed |
| I'll put together the proposal by mid-December. | a date | no date | "mid-<month>" was not parsed |

Hold-out, after fixes (not fixed, so the hold-out stays honest):

| Comment | Expected | Detector returned | Likely cause |
| --- | --- | --- | --- |
| I'm going to rewrite the intro by 12/03. | promise | nothing | "rewrite" is not in the strong-verb list, and 12/03 is deliberately treated as ambiguous between day/month and month/day, so there is no date to rescue the weak lead |
| @Uma Patel has the action to review the risk log by Friday. | promise for Uma | nothing | "has the action to" is not a recognized mention-commitment phrase |

How the ambiguous comments came out (not scored):

- **Detected:** "I'll try to…", "Hopefully I'll…", "I'll probably…", "Unless legal objects, I'll…" and "Run `npm run build` and I'll check the output."
  The hedged ones are returned at **medium** confidence, by design.
- **Not detected:** the other 12.

## Fixes made

All are general rules, not corpus-specific strings. Each one has a unit test in
`test/dates.test.ts` or `test/detect.test.ts`.

1. **Time of day before a weekday.** "EOD/COB/close of business/noon" followed by a weekday ("by COB Thursday", "EOD on Friday") now resolves to that weekday.
   "by EOD" alone still means today. "by noon tomorrow" resolves to tomorrow.
2. **Noon.** "by noon" or "before midday" with no other day resolves to the day of writing.
3. **Hours.** "in/within N hours" resolves to whole days, rounded down so the due day is never later than promised. "within 48 hours" gives +2 days; "in 2 hours" gives today.
4. **Mid-month.** "mid-<month>" resolves to the 15th with month precision.
5. **"I'll miss …".** This is treated as an absence note, not a commitment.

## Regression guard

`test/detection-eval.test.ts` fails if:

- the main corpus drops below the measured values: precision 1.0, recall 1.0, all owners and all due days correct; or
- the hold-out set drops below precision 1.0 or recall 0.857.

Lower a floor only with a written reason in this file.
