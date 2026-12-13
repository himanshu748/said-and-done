# Devpost submission copy — Said & Done

- **Category:** Apps for Business Teams
- **Bonus:** Best Marketplace published app (submitted for listing; review ticket `ECOHELP-188754`)
- **Devpost URL:** https://devpost.com/software/said-done-fmg1ez
- **Demo video:** https://youtu.be/pN2xOBoVOBk
- **Interactive browser walkthrough:** https://said-and-done-walkthrough.vercel.app/
- **Repository:** https://github.com/himanshu748/said-and-done

## Tagline

Turn promises in Jira and Confluence into dated follow-ups. When the owner replies "Sent," the ledger can mark the promise kept.

## Gallery captions

1. Jira ledger: open, due this week, overdue and kept-on-time counts on real issues.
2. Issue panel: the promises made on this Jira issue.
3. A "Sent" reply marks the promise kept.
4. Reminder comment mentioning the owner on the day it is due.
5. Confluence ledger after scanning real pages and action items.

---

## Project description (paste into Devpost)

### Try the promise ledger

**Category:** Apps for Business Teams. **Bonus:** Best Marketplace published app (submitted for listing; review ticket [ECOHELP-188754](https://ecosystem.atlassian.net/browse/ECOHELP-188754), Atlassian sign-in required — not yet published).

- [Interactive browser walkthrough](https://said-and-done-walkthrough.vercel.app/) (no Atlassian account needed): filter to **Overdue**, mark a promise **Kept**, or open **Prepare handoff** to copy an owner's update with source links.
- [Install the unlisted judge build for Jira and Confluence](https://github.com/himanshu748/said-and-done#try-the-native-judge-build) on a test site where you administer both products (see [editions note](https://github.com/himanshu748/said-and-done/blob/main/docs/EDITIONS.md)).
- [Watch the demo](https://youtu.be/pN2xOBoVOBk) · [Judge proof and limits](https://github.com/himanshu748/said-and-done/blob/main/PROOF.md) · [Source on GitHub](https://github.com/himanshu748/said-and-done).

**How it meets the technology requirement:** A Forge app (Runs on Atlassian eligible) using Jira and Confluence product triggers, an hourly scheduled trigger, Forge KVS storage, and Custom UI modules in both products (Jira global page + issue panel, Confluence global page + byline), plus a read-only Rovo agent and MCP tools. Zero external egress and no external AI service.

### Inspiration

Most work promises happen in passing — a Jira comment or a line in Confluence meeting notes. Nobody files a separate ticket for "I'll send the updated budget by Friday," so it lives only in the writer's memory until someone asks on Monday whether it ever went out. Said & Done tracks those commitments where people already write, without adding forms or fields.

### What it does

- **Finds promises where they are written:** Watches Jira comments, Confluence pages, page comments, and dated action items (`"I'll"`, `"I will"`, `"let me"`, `"we'll"`, `"@Ana will…"`, `"@Ana to…"`). Ignores questions, reported speech (`"you said you'd…"`), conditionals, absence notes (`"I'll miss standup tomorrow"`), and code blocks.
- **Resolves owner and due date in the writer's time zone:** Handles 25+ date phrasings (`Friday`, `next Tuesday`, `EOD`, `COB Thursday`, `by noon`, `within 48 hours`, `in 3 business days`, `end of Q1`, `mid-December`, and Confluence date chips) relative to the comment timestamp and author's Atlassian time zone.
- **Settles follow-ups from natural replies:** An owner replying `"Sent, here it is"` marks the promise **Kept**; `"running a day late"` marks it **Slipping**; ticking a Confluence action item marks it **Kept**. Negation (`"I haven't sent it yet"`) is checked before settling. **Not a promise** hides false matches permanently (with Undo).
- **Bounded reminders in the original thread:** Posts one reminder comment mentioning the owner the day before the deadline and one after it passes, then stops — with deduplication so duplicate reminders aren't sent.
- **Shared Jira & Confluence ledger + handoff queue:** Shows open, due-this-week, overdue, and kept-on-time counts, **Mine** filter, **Owner** filter, **Prepare handoff** copyable update, and **Scan last 30 days** for content the viewer can see.
- **Read-only Rovo agent (`Promise Keeper`):** Exposes `list-promises`, `promise-stats`, `promises-for-item`, and `owner-queue` (which matches one exact Atlassian account ID without conflating shared display names). Native Rovo chat was checked once on 2 Dec 2026 with a synthetic promise ([receipt](https://github.com/himanshu748/said-and-done/blob/main/docs/evidence/native-rovo-2026-12-02.md)).

### Measured detection accuracy (synthetic evaluation)

Measured on 8 Dec 2026 through the real `adfToBlocks` → `detectPromises` pipeline ([full report and every miss](https://github.com/himanshu748/said-and-done/blob/main/docs/DETECTION_EVAL.md)):

| Set | Precision | Recall | Owner accuracy | Due-day accuracy |
| --- | --- | --- | --- | --- |
| Main corpus (154 synthetic comments, after fixes) | 1.000 (73 TP, 0 FP) | 1.000 (0 FN) | 73 / 73 | 73 / 73 |
| Un-tuned hold-out (26 comments, scored once) | 1.000 (12 TP, 0 FP) | 0.857 (2 FN) | 12 / 12 | 12 / 12 |

The two hold-out misses (`"rewrite"` with ambiguous `12/03`, and `"@Uma Patel has the action to…"`) are left documented without post-hoc tuning so the hold-out stays an honest signal. Both sets are small and synthetic; neither measures real team traffic.

### Live judge-test run (28 November 2026)

On the installed judge build ([receipt](https://github.com/himanshu748/said-and-done/blob/main/docs/evidence/native-forge-2026-11-28.md)):
- **Jira:** A completion reply moved the test budget promise to **Kept**; a delay reply marked a second promise **Slipping** while keeping its due date; scan read 8 items and picked up 1 new promise.
- **Confluence:** A threaded reply moved the checklist promise to **Kept**; scan read 13 items and picked up 1 new promise.

### How Said & Done differs from Standby

Both entries are by the same author in Apps for Business Teams and share zero source code ([full comparison](https://github.com/himanshu748/said-and-done/blob/main/docs/DIFFERENCE_NOTE.md)):
- **Said & Done** is an event-driven, persistent Forge KVS promise ledger powered by natural-language commitment and reply detection (Marketplace bonus; no Teamwork Graph).
- **Standby** is an on-demand absence bus-factor drill powered by Teamwork Graph overlap scoring with no persistent ledger (Teamwork Graph bonus).

### How we built it

Forge (Runs on Atlassian), Jira and Confluence triggers, hourly scheduled trigger, Forge KVS, and React + Vite Custom UI (responsive, dark theme, reduced-motion, keyboard focus). Deterministic TypeScript core (`src/core`, no Forge imports) with user-context REST permission checks on every list and edit. Tested with Vitest unit/evaluation suites, Playwright UI tests against a mocked bridge, and CI on every PR.

## Built With

`atlassian-forge`, `atlassian-rovo`, `confluence`, `custom-ui`, `forge-kvs`, `jira`, `playwright`, `react`, `typescript`, `vite`, `vitest`
