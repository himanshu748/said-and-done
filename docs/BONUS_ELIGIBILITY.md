# Bonus prize eligibility (Codegeist 2026)

This maps each bonus to the modules in [manifest.yml](../manifest.yml) at this commit.
A submission can win at most one bonus prize. Claiming one is the owner's call on Devpost.

| Bonus | Requirement (from the official rules) | Evidence in this app | Status |
| --- | --- | --- | --- |
| Best Agents | A Rovo agent in the Forge app | `rovo:agent` `promise-keeper`, manifest line 56. It uses 4 read-only GET actions from line 71: `list-promises`, `promise-stats`, `promises-for-item`, `owner-queue`. Native chat was observed once on 2 Dec 2026 ([evidence](evidence/native-rovo-2026-12-02.md)) | Meets the module requirement |
| Best app with Atlassian MCP | Uses the Forge `rovo:mcp` module | `rovo:mcp` `promise-keeper-mcp`, manifest line 127, exposes the same 4 tools | Meets the module requirement. No native MCP-client run is recorded in the repo |
| Teamwork Graph | Calls the Teamwork Graph API | No `requestTeamworkGraph` call and no `read:graph:*` scope | Not met |
| Marketplace | Submitted for Marketplace listing | The README cites review ticket ECOHELP-188754 (sign-in required). It is not published | Depends on the ticket. Verify it in a browser |

Line numbers refer to this commit. Re-check them if the manifest changes.
