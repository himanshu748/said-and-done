# App editions: primary build and judge build

There are two Forge app identities. This explains why the install link and
`manifest.yml` show different IDs. Everything below comes from this repository; anything the
repository cannot show is listed under **Unknown**.

| | Primary build | Judge build |
| --- | --- | --- |
| App ID | `c5a4118b-8f7d-4258-97ef-4a52bca722ba` ([manifest.yml line 2](../manifest.yml)) | Supplied as `JUDGE_APP_ID` at deploy time; not stored in the repo |
| Purpose | The app submitted for Marketplace listing ([README](../README.md#try-the-native-judge-build), review ticket ECOHELP-188754) | An unlisted copy for Codegeist judges ([docs/development.md](development.md#try-it-on-an-atlassian-site)) |
| Source | This repository | The same source. [`scripts/judge-build.sh`](../scripts/judge-build.sh) copies the tree and replaces **only** the `app.id` line |
| Install link | — | The signed link in the README points at the developer-console install path `700d5de2-08d6-447f-8640-89ba451c16af` |

`test/judge-build.test.ts` checks that the script:

- changes only the app identity;
- refuses an empty, malformed or primary ID;
- deploys nothing for an unknown argument.

## Unknown from the repository

- **The judge app ID itself.** It is not in the repo. The repo does not prove that the install-link path
  `700d5de2-…` is the judge app's ID rather than a separate install token.
- **Which commit the judge build was last deployed from**, and its version number.
  Neither is recorded.
- **Which build the 2 December native Rovo check used.** The [evidence](evidence/native-rovo-2026-12-02.md) does not say.
  The 28 November check says it used the installed judge build.

## Before the Codegeist deadline (owner)

Run `bash scripts/judge-build.sh --check` with the real `JUDGE_APP_ID`. Then decide
whether to redeploy the judge build from the submitted commit. After that, install the
link on a fresh site and record the version shown, with the date, in `docs/evidence/`.
