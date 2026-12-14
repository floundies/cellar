# Set up your cellar

Use **one private installation per household**. Start locally to see how the app works. You can later move your collection with a complete backup.

## On your computer

1. Install Node.js 22.19 or newer with npm. Use a private folder outside a shared drive. Open a terminal at the folder containing package.json. If you have an existing cellar here, follow the upgrade steps below first.
2. Run this command from the project folder.

   ```sh
   npm run local
   ```

3. Open [127.0.0.1:8787](http://127.0.0.1:8787) **on that computer**. Open `.dev.vars` privately using a local text editor. Copy only the 64 characters after `CELLAR_OWNER_KEY=` into the form. Save the key in a password manager. Do not post it in chat or put it in a URL.
4. Choose **Set up my cellar**. Add a rack, a fridge or both, enter one wine and its slot, and choose the styles you like. You can leave any step blank. **Finish setup** saves your choices together, without changing AI limits. Existing layouts are preserved. If moving an existing collection, choose **Import wines or restore a backup** before creating any storage.

**Skip for now** hides the guide on this browser. Reopen it in **Settings → Getting started** while your cellar is still empty. **Preview setup** lets you try the entire guide with a blank layout at any time. Preview choices are never saved.

On first use, npm downloads the locked dependencies with package install scripts disabled. The installer builds the app, applies pending migrations locally and verifies the sign-in page and anonymous access denial. Wait for “sign-in verified”. If the port is taken, set the environment variable CELLAR_PORT to another free port between 1024 and 65535 for both install and restart. Use the address printed by Cellar. It preserves an existing valid owner key. Local data lives under `.wrangler/state/`. Stop with Ctrl+C. Start again with `npm start`. Keep using the same project directory. Avoid mixing localhost and 127.0.0.1, which have different cookies.

If the local configuration is incomplete, protect the existing file before editing. It needs a line with CELLAR_OWNER_KEY followed by an equals sign and exactly 64 random lowercase hexadecimal digits. A fresh install generates this for you. Never copy the illustrative empty value from .env.example over a working configuration.

## Optional AI

Inventory, storage, journaling and manual planning work without AI. For label recognition, voice, research and recommendations, use a dedicated OpenAI API project key under your own account. Provider charges are separate from hosting.

1. Add `OPENAI_API_KEY` to .dev.vars for local use, or as a secret in your deployed Worker's settings. Never put the value in source, a Vite client variable, a command argument or chat. Restart the local server after changes.
2. Check that the selected models are available to your project. Optional server settings `CELLAR_TEXT_MODEL`, `CELLAR_VISION_MODEL` and `CELLAR_VOICE_MODEL` override the defaults. Text and vision use the Responses API with structured output. Research uses web search and the sommelier uses tools. Voice uses the audio transcription API. A model with different capabilities may require code changes.
3. After Settings shows **API key configured**, set daily and monthly limits when ready. Without a key, **Add wine → Enter a wine manually** works without uploading a label. If you remove a key, you can still reset existing limits to zero. Check those limits before reconnecting.
4. Zero in either field blocks new billable actions. Expand **How much does each action reserve?** in Settings for estimates. An evening plan reserves $0.04. Comparing seven wines to your taste reserves $0.04, plus any scans or optional research. Research adds $0.10 for each group of up to four wines. Reservations reset on UTC boundaries and may include failed requests. Check actual charges with your provider.

## Recommended hosting for phone access

For a private Site with ChatGPT sign-in, see [SITES.md](SITES.md). Keep this separate from the local folder. Each copy has independent data. Moving a backup is a one-time transfer.

## Optional Cloudflare hosting

For access across devices, use your own [Cloudflare account](https://developers.cloudflare.com/workers/get-started/guide/). This path creates real resources and can incur charges. R2 must be available in your account. Decide whether to proceed before running cloud commands. Never forward the local development port or publish the dist directory separately.

**Before you start** — run the local steps first. Make a complete backup if you already have data. Ensure you're signed into the right account. Use the CLI bundled with the project.

```sh
npx wrangler login
npx wrangler whoami
```

Choose unique names with lowercase letters, digits and hyphens. Replace the examples below. Create a fresh D1 database and a private R2 bucket. If prompted to modify the default configuration, decline automatic updates. Keep wrangler.jsonc local-only.

```sh
npx wrangler d1 create my-cellar-db
npx wrangler r2 bucket create my-cellar-photos
```

Use the database UUID from the previous step in place of DATABASE_UUID. The next command only creates two ignored files on your computer. It refuses to overwrite them.

```sh
npm run configure:owner -- my-cellar-app my-cellar-db DATABASE_UUID my-cellar-photos
```

Review the names and bindings in `wrangler.owner.json`. The separate `.owner.secrets` file contains a newly generated **hosted** owner key, different from your local one. Save this key privately. Leave the bucket private. Do not use any original author's project, database, bucket, domain, API key or data.

After confirming the account and database, apply migrations, build the app and check the Worker package.

```sh
npx wrangler d1 migrations apply DB --remote --config wrangler.owner.json
npm run build
npx wrangler deploy --dry-run --config wrangler.owner.json
```

Only after the owner explicitly chooses to publish their private instance, deploy the Worker with its secret.

```sh
npx wrangler deploy --config wrangler.owner.json --secrets-file .owner.secrets
```

The generated configuration uses a workers.dev address. Anyone with that URL can see the login screen. Private data requires the owner key. Open the HTTPS address in a private window, confirm anonymous visits to /api/cellar return 401, then sign in with the hosted key. Check the empty collection before importing any data. Open the same HTTPS address on your phone to use it there. A home-screen shortcut is optional.

See [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [R2 bucket creation](https://developers.cloudflare.com/r2/buckets/create-buckets/) and [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/) for provider details.

## Back up, restore and upgrade

- Download a complete backup from **Settings** before every upgrade. Protect the ZIP like the original data. Keep it outside the working folder. Make a second copy in secure storage. The current archive limit is 64 MB. Confirm it downloaded successfully.
- To move, choose **Import wines or restore a backup** in setup, or **Settings → Restore backup**. A fresh installation is easiest. If you created only empty storage and want the layout from the ZIP, open **Cellar**, edit each empty rack or fridge and confirm deletion. The storage edit history stays intact. Restore the ZIP in Settings. If you want to keep the current layout or have wines, conversations or other records, use a separate fresh installation instead.
- Confirm bottle counts, locations, photographs and journal entries before retiring the original copy. Configure secrets separately. After a restore, spending limits are zero. Inventory CSV import adds quantities and is not a full restore.
- For a local upgrade, keep .dev.vars and .wrangler/state intact. Review changes, update the source in the same directory, then run `npm ci --ignore-scripts` and `npm run local`. The installer reuses installed dependencies on later runs, so refresh them explicitly when upgrading. Do not remove the original instance before verifying its replacement.
- For Cloudflare upgrades, keep the same owner configuration and resource IDs. Back up, review migrations, run remote migrations against the intended database, rebuild and dry-run. Deploy with the same config **without** --secrets-file for routine updates. This avoids overwriting a rotated secret with an older value. Check the current settings after deploying.
- A lost local folder can mean a lost local database. A lost key can be rotated without deleting the database. See [SECURITY.md](SECURITY.md).
