# Development

The frontend is a React and Vite client. The only supported server is the Cloudflare Worker in worker/index.ts. It gates private requests with worker/session.ts. API handlers use D1 for records and R2 for photos. The same Worker runs locally under Wrangler. Database changes go into new SQL files in drizzle/. Keep sessions and credentials out of backup tables.

## Verify changes

Use an isolated checkout and synthetic data. Node.js 22.19 or newer is required. The test runner uses Node's SQLite implementation.

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run build
npm run package:worker
npm run test:install
npm run check:release
npm audit
```

The installation test needs loopback access. It uses disposable directories, local emulations and generated keys. It tests two separate installations and repeat setup. It never reads your working cellar or uses a live AI key. The packaging command runs a dry run. Neither command deploys anything.

The repository checks run with read-only GitHub permissions and no production credentials. Never add a deployment token to a pull request workflow. Keep integration tests offline and use explicit opt-in for any new paid provider tests.

## Before a release

Review the exact tracked files and commit author details. Use a separate private installation for personal data. Check source history with an independent secret scanner, review artwork and sample data, confirm reuse rights, and check that the installation guide works on a new machine. The built-in release check catches common cases and is not a complete secrets audit. Enable private vulnerability reporting, push protection and dependency alerts in repository settings where available. Keep personal configuration and data out of screenshots and issues.
