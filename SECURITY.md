# Security and privacy

Cellar has one owner per installation. Each installation has a private D1 database and private R2 storage. Local and standalone Cloudflare installations use independently generated 256-bit owner keys. Local development uses emulated storage. Do not enable public bucket access.

## Sign-in and recovery

**ChatGPT Sites** requires a dedicated owner-only Site. The Sites gateway handles sign-in. Before first access, the server checks a digest of the policy owner's email, then pins the Site-specific user ID by digest in D1. The owner binding stays outside backups. Treat digests as private. Do not widen the audience, grant project access or run the Sites entry point on a host where clients can set the identity headers. Never reset the binding to work around a sign-in problem.

**Local and Cloudflare** sign-in accepts only the owner key. The browser receives a seven-day HttpOnly, SameSite=Strict session cookie, marked Secure on HTTPS. The Worker stores a digest tied to that key. Signing out revokes the current session. Changing the owner key invalidates previous sessions. Sessions and secrets are excluded from app backups. Do not rely on a shared browser to protect an unattended account.

The local server is for a trusted computer on loopback. Keep .dev.vars private and protect the computer and backups with disk encryption. For hosted use keep the Worker behind HTTPS, set provider usage alerts, and consider an additional gate such as Cloudflare Access and request rate limits. The internet-facing login still consumes resources. Never share a single installation with unrelated households.

There is no password reset email or central operator. If you lose a key, generate a new one using a trusted password manager or cryptographic generator (64 random lowercase hex digits). Replace only CELLAR_OWNER_KEY in the private local file and restart, or update the corresponding Worker secret in your account. Do not delete storage. Rotate any exposed AI key at the provider too.

## Information leaving your device

- Local mode stores data on your computer. A hosted installation stores it with your hosting provider. Complete backups are **unencrypted ZIP files** containing private records and photos. Keep them outside the project. CSV is a partial inventory export.
- AI is optional. A configured server key and positive daily and monthly limits are required for paid requests. A feature may send wine and price details, preferences, notes, conversation, bottle locations, uploaded images or audio to OpenAI. Research can also use web search. Treat costs displayed by Cellar as estimates. Use provider controls too.
- Nearby search is optional. It sends coordinates rounded to three decimals to OpenStreetMap Overpass after location permission. Enter a place manually to avoid that request. External links lead to third-party sites.
- Never submit a backup, photograph, raw server logs or credentials to a public issue tracker.

## Reporting

Use GitHub's private vulnerability reporting option if enabled, or contact the maintainer privately. Give the revision, affected component and expected behavior using synthetic examples. Do not test against someone else's installation.
