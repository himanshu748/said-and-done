# How Said & Done differs from Standby

The two entries are by the same author, and both are Forge apps for Jira and Confluence.
Codegeist requires multiple entries to be substantially different. The comparison below
is based on each repository's own README and manifest.

| | Said & Done | Standby |
| --- | --- | --- |
| Question it answers | "What did people promise in comments, and was it kept?" | "If this person is away, what work stalls and who can cover it?" |
| Trigger | Event-driven. Jira comment and Confluence page or comment triggers, plus an hourly reminder job | On demand. A person picks a teammate and the dates they are away |
| Core technique | Natural-language commitment detection: owner, action and due date in the writer's time zone, from comment text. Later replies resolve each promise to Kept or Slipping | Coverage scoring across assignees, project leads, page owners and Teamwork Graph relationships |
| State | A persistent promise ledger in Forge KVS | No ledger. Each drill is computed when asked |
| Writes | None to Jira or Confluence content. It only reads and records in its own storage | It can create a Confluence handover draft and reassign selected Jira issues after a second confirmation |
| Atlassian platform features | `rovo:agent` + 4 actions + `rovo:mcp`. No Teamwork Graph | Teamwork Graph (`read:graph:*` scopes), plus its own Rovo agent |
| Surfaces | Jira issue panel, Confluence byline, ledger pages | Global page in Jira and Confluence, plus a Jira issue panel |

They share no source code. Each repository has its own detector or scoring engine
and its own tests.
