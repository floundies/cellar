# A private Cellar on ChatGPT Sites

Use this option if you want to open the same cellar from your phone and computer and have access to ChatGPT Sites with private hosting, D1 and R2. Your agent needs the Sites integration. If unavailable, use [local installation or your own Cloudflare account](SETUP.md).

## What to ask for

> Use the Cellar GitHub repository to set up a new private ChatGPT Site for me alone. Follow SITES.md. Keep AI off, verify the audience and show me the setup before deploying.

You sign in through ChatGPT on **your own private Site**. Never give anyone your ChatGPT password. A different ChatGPT user cannot use their login to claim your collection. Each Site has separate storage. Optional wine research and other AI features need separate server-side configuration and spending limits. Sign-in alone does not enable them.

A fork is useful for proposing improvements. Keep the hosted project and its .openai directory entirely separate from any GitHub fork. Never deploy a public copy of this Worker.

## Instructions for a Sites-enabled agent

Use the installed Sites skill and its current helper paths. These steps apply only to a requested hosted installation. A local install never calls Sites.

1. Verify support for a private owner-only Site with D1 and R2. Obtain approval for hosting and any costs. Review the source and run the checks in CONTRIBUTING.md in a clean checkout. Export the reviewed commit with `git archive` into a fresh template directory. Do not copy a working folder, credentials, Git metadata, databases or local configuration.
2. In a separate empty private project, use the Sites project setup helper with `--template-source` pointing to that sanitized directory. Keep the existing React and Worker build. For a new project use the native create_site operation once. Persist the ID with the Sites set-project-id helper, without a static directory. Retain the source credential only for the native workflow. Never put it in a command, file, repository or chat.
3. Read fresh get_site metadata. Stop if the Site is Page-linked, shared, pending, has ambiguous ownership or the audience cannot be confirmed as only the requesting owner. Verify the Site ID, owner and access mode directly. Do not change sharing to work around a failed check.
4. Run `node scripts/configure-sites.mjs` with a **reduced access_policy object** as JSON on private stdin. Select the fields below from that Site's actual policy. Never pass a full tool response, access token or credential. Do not invent missing values.

   - Include project_id, access_mode, allowed_account_user_ids, allowed_workspace_group_ids, allowed_tenant_group_ids, allowed_groups and allowed_users. Include allowed_editors and external_visitor_count when present.
   - For users and editors retain only account_user_id, role, email, pending and is_external. The single allowed user must be the verified owner with an email. Check all groups and other grants are empty.
   - The helper checks for a custom owner-only audience, adds the DB and BUCKET bindings to .openai/hosting.json and writes a Site-specific owner digest to .openai/cellar-owner.json. Both files belong only in this private Sites source. The original email is not written to the build.

5. Install locked dependencies using the Sites workflow. Run `npm run check`, `npm test` and the Sites build helper, which invokes `npm run build`. Expect dist/server/index.js with embedded assets, dist/.openai/hosting.json and dist/.openai/drizzle. Keep the Worker behind the Sites identity gateway. Never deploy worker/sites.ts through Wrangler or another server.
6. Use the native source workflow for this ID to package the checked build. Pass credentials only through its hidden input. Respect any request to stop before deployment. After explicit approval recheck the owner-only audience, use the private deployment operation and confirm the returned audience and URL. Never publish publicly or enable group access.
7. Have the owner visit first. Only a matching authenticated account can initialize the binding. Later visits require the same Site-specific user ID. Verify sign-in is required, the owner sees an empty cellar, sign-out works, and the signed-out API cannot return inventory. Leave provider secrets unset and budgets at zero.

## Upgrades

Download and protect a complete backup first. Reopen the same private project using the native Sites workflow. Preserve its ID, owner digest, storage, migration history, secrets and access policy. Review each upstream change before applying it. Repeat the policy, build and private deployment checks. Do not replace the entire directory, create a new Site, clear owner data or push the private project to GitHub. If the identity no longer matches, stop and verify account ownership before attempting recovery.
