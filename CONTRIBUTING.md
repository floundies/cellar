# Contributing to Cellar

## Send an improvement back

1. [Fork Cellar on GitHub](https://docs.github.com/en/get-started/quickstart/fork-a-repo) if you want to contribute. Use a clean development checkout of the fork. Leave your installed copy and private Sites project alone. Set the original repository as `upstream` and verify that `origin` is your fork.
2. Fetch upstream and make a topic branch from the latest main. Port only the change you want to share. Add a regression test using invented data. Keep configuration and personal details out of the branch, including Git author metadata if you prefer a private email.

   ```sh
   git fetch upstream
   git switch -c improve-cellar upstream/main
   ```

3. Run the checks below. Stage selected files individually. Review `git diff --cached`, commit locally and inspect every commit in `upstream/main..HEAD`. Never send a backup, .openai directory, credentials, logs, real photos or deployment configuration.
4. When you choose to share, push the topic branch to **your fork** and [open a pull request](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request-from-a-fork) against the original repository's main branch. Include the behavior change, test results and any migration or privacy implications. For a security issue follow SECURITY.md privately.

A public fork is visible to others. Opening a pull request puts a specific change in the maintainer’s review queue. The maintainer can request edits, accept the change or decline it. Merging updates the shared source. Each owner chooses when to upgrade. Nothing here deploys to personal installations.

## Development

The React and Vite client uses a shared Worker router in worker/router.ts. Local and Cloudflare copies start at worker/index.ts and use worker/session.ts. Private Sites builds use worker/sites.ts behind the Sites gateway. Keep the two identity mechanisms separate. API handlers use D1 for records and R2 for photos. Database changes go into new SQL files in drizzle/. Keep sessions, owner identity and credentials out of backups.

## Verify changes

Use an isolated checkout and synthetic data. Node.js 22.19 or newer is required. The test runner uses Node's SQLite implementation.

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run build
npm run package:worker
npm run test:sites
npm run test:install
npm run check:release
npm audit
```

The Sites test builds a disposable Worker with synthetic identity and an in-memory database. The installation test needs loopback access. It uses disposable directories, local emulations and generated keys. It tests three separate installations. The first two check repeat setup, isolation, sign-in and backup recovery after deleting empty storage. The third checks onboarding, bottle placement and duplicate submissions. It also checks that a missing API key prevents enabling paid features. It never reads your working cellar or uses a live AI key. The packaging command runs a dry run. Neither command deploys anything.

The repository checks run with read-only GitHub permissions and no production credentials. Never add a deployment token to a pull request workflow. Keep integration tests offline and use explicit opt-in for any new paid provider tests.

## README screenshots

Capture the real app in a disposable local installation with invented wine records and notes. Keep the browser frame, URLs, accounts, keys and real photographs out of the images. Review the full frame, strip metadata and save WebP files in docs/screenshots. Only the four gallery filenames are allowed by the release check. Keep screenshots outside public so they stay out of the app bundle.

## Before a release

Review the exact tracked files and commit author details. Use a separate private installation for personal data. Check source history with an independent secret scanner, review artwork and sample data, confirm reuse rights, and check that the installation guide works on a new machine. The built-in release check catches common cases and is not a complete secrets audit. Keep personal configuration and data out of screenshots and issues.

### GitHub security checklist for maintainers

These settings apply to the shared source repository. Configure them only after the owner separately authorizes repository creation. Nothing in this checklist requires access to anyone’s running cellar.

- [ ] Follow [GitHub’s security quickstart](https://docs.github.com/en/code-security/getting-started/quickstart-for-securing-your-repository). Verify secret scanning and push protection are enabled where available. Enable Dependabot alerts and security updates. The weekly npm and Actions update schedule is in `.github/dependabot.yml`.
- [ ] Enable [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/configuring-private-vulnerability-reporting-for-a-repository) and confirm the reporting option is visible. Direct security reports to [SECURITY.md](SECURITY.md).
- [ ] Keep Actions permissions read-only by default. Review untrusted fork workflows before running them. Do not add owner keys, deployment credentials, private bindings or AI secrets. The verification workflow uses pinned actions, local emulation and a packaging dry run.
- [ ] After the first successful **Cellar checks** run, [protect the default branch](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches). Require pull requests and the **verify** check. Block force pushes and branch deletion. Require an additional approving review only if a second maintainer is available.
- [ ] Confirm the rendered README, gallery and setup links using the exact revision being shared. Recheck the release archive against that revision. Verify these settings before announcing the repository.
