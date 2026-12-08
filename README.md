# Said & Done

A Jira and Confluence ledger that tracks promises and follow-ups.
[Try the sample ledger](https://said-and-done-walkthrough.vercel.app/) ·
[Install on a test site](#try-the-native-judge-build) ·
[Watch the demo](https://youtu.be/_fGu7I4yyG0) ·
[Judge proof and limits](PROOF.md)

<img src="docs/screenshots/jira-ledger-real.png" width="640" alt="Said & Done ledger with open, overdue, and kept follow-ups">

Said & Done gives a promise an owner and a due date, tracks replies, and sends
reminders in the original conversation. Use **Mine** to see your own follow-ups
and **Not a promise** to dismiss a false match. Use **Prepare handoff** to turn
the open promises matching your filters into a copyable update with source links.
Select an **Owner** to review and share that person's queue without matching
promises that merely mention them.

In the browser demo, start with **Overdue**, then choose **Prepare handoff** to
see what you can share. This uses sample data and resets on reload.

## How it uses Atlassian

Forge listens for Jira and Confluence changes, stores follow-ups in Forge KVS,
and runs scheduled reminders. The Jira issue panel, Confluence byline, and
ledger show the same state. Detection uses the text and dates on the site.

## Rovo agent and MCP

Promise Keeper is a read-only Rovo agent for the ledger. It can list visible promises, summarize ledger counts, inspect one Jira issue or Confluence page, and return an open handoff queue for one exact account ID via `owner-queue`. The queue excludes other owners even when their display names match. The same actions are exposed as MCP tools.

On a site with Rovo chat, select **Promise Keeper** and ask: “Show open and
slipping promises for Atlassian account ID `<account-id>`.” The actions ship
in both the [primary and judge builds](docs/EDITIONS.md). Native Rovo chat was checked once,
on 2 December 2026, with one synthetic promise
([receipt](docs/evidence/native-rovo-2026-12-02.md)): Promise Keeper returned the right
status and due date. The underlying action call was not traced separately, and one
result does not establish accuracy across sites or permissions.

Detection accuracy on a labelled synthetic corpus, every miss included, is in
[docs/DETECTION_EVAL.md](docs/DETECTION_EVAL.md). [Bonus eligibility](docs/BONUS_ELIGIBILITY.md) ·
[How this differs from Standby](docs/DIFFERENCE_NOTE.md).

## Try the native judge build

Use the signed **[Said & Done (judge build) install link][judge-install]**
(also in the [Codegeist entry](https://devpost.com/software/said-done-fmg1ez)). An admin
installs it on an Atlassian Cloud test site with Jira and Confluence.

The app was submitted for Marketplace listing and is in review, not published.
See [review ticket ECOHELP-188754](https://ecosystem.atlassian.net/browse/ECOHELP-188754) (Atlassian sign-in required).

- [Judge setup and repeatable checks](docs/development.md#try-it-on-an-atlassian-site)
- [Recorded native Jira and Confluence checks](docs/evidence/native-forge-2026-11-28.md)

## Try the local fixture

From a fresh clone with Node 22 or newer:

~~~sh
npm ci && npm run demo
~~~

Open [localhost:4173](http://localhost:4173) to try the ledger with sample data.
Run **Try a Promise Keeper action**, then switch the same Confluence owner's
fixture caller to **Jira only** and rerun it: the cited promise disappears.
This exercises the shared owner-queue filter with simulated visibility, not native Rovo.
This path uses a mocked Forge bridge. It resets on reload and does not connect
to Jira or Confluence.

[Video](https://youtu.be/_fGu7I4yyG0) · [Devpost](https://devpost.com/software/said-done-fmg1ez) ·
[Privacy](PRIVACY.md)

[MIT License](LICENSE).

[judge-install]: https://developer.atlassian.com/console/install/700d5de2-08d6-447f-8640-89ba451c16af?signature=AYABePwXkwrYe7Ozv0PHuJW5WVwAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBg9i12WVAQE3lAFdPPM79CwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDMA6Jq6J0JwptE%2FSNgIBEIA7J0v%2BsKbGg6HIdcj%2BJHPbAkQSI9MgLE5QF7rWvZkDlXHJ8YolpoNATmpETAiCAB9%2BLor5N8kXVAwKVlQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgH1HExwMdvxRx3VD4FQfG2rAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMpm95FbFXzqMrvJNWAgEQgDs%2F3PXZ3veuseaXE7aR8Iw3zbb14mwowu9DF7kwzqJTuQBiXRjRO9NMg15hxVIYZkmza005qDFAFIxSlQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAU%2F0HarmszNmS%2BE%2Bbjm6T1IAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAw6xl5ytXaAlP0JZogCARCAO2196xtCiLBOCi786JMZhtu5B2fHzNb94oMDVUSCnAsjQHN%2FlMsxjw410ETT8WEq2%2BgIy5iZ16bziBhMAgAAAAAMAAAQAAAAAAAAAAAAAAAAAFJyReV94ZUGbl9eHSZ2plL%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLPD%2Be%2F4Cozs5YaL56yk%2Ful10gP%2BNXi9BQtzafHBwakXwto8h31BMFR9mPBtDtwQCQF2GhgA2lFOtszcj0L%2BSKvrtw%3D&product=jira&product=confluence
