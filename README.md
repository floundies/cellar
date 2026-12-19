# Cellar

A private wine cellar for one household. Find a bottle by its rack and shelf, remember what you loved, and plan dinner around wines you already own.

[Install with an agent](#ask-an-agent-to-install-it) · [Run locally](#run-locally-yourself) · [Set up ChatGPT Sites](SITES.md)

![Cellar on desktop with a Sonoma vineyard, tonight’s Bandol Rosé and drinking windows for 34 bottles](docs/screenshots/overview.webp)

<p align="center">
  <img src="docs/screenshots/tonight.webp" width="32%" alt="Cellar on mobile with a Tuscan vineyard and a Bandol Rosé on shelf 3, slot 1 of the kitchen fridge">
  <img src="docs/screenshots/racks.webp" width="32%" alt="Dining room rack with 20 of 25 slots filled, showing vintages and open spaces by shelf">
  <img src="docs/screenshots/journal.webp" width="32%" alt="Wine journal with ratings and tasting notes for Etna Rosso and Sonoma Coast Pinot">
</p>

## Choose where Cellar runs

The screenshots show a sample collection. Each installation starts with an empty collection and its own storage.

| I want to… | Choose | Sign in with |
| --- | --- | --- |
| Use my own computer | [Local install](SETUP.md) | A private key generated on that computer |
| Use my phone and laptop from anywhere | [ChatGPT Sites](SITES.md), our recommended hosted option when available | My ChatGPT account on my own private Site |
| Manage hosting myself | [My own Cloudflare account](SETUP.md#optional-cloudflare-hosting) | A separate hosted owner key |

## Ask an agent to install it

Copy this repository’s GitHub URL. Give Codex, Claude Code or another coding agent running **on your computer** this request, replacing the bracketed text with the URL.

> Install Cellar from [GitHub URL] locally on my computer for my own use. Read AGENTS.md, start it and verify sign-in. Keep my data private and leave AI off.

An agent with terminal access can do the setup. A chat-only assistant can walk you through it. A remote coding sandbox installs on its own machine. For the hosted option, ask a Sites-enabled agent to follow [SITES.md](SITES.md) for a new owner-only Site instead.

**Planning to customize Cellar?** We recommend [forking the repository](https://docs.github.com/en/get-started/quickstart/fork-a-repo) so you can propose changes back through a [pull request](CONTRIBUTING.md). A fork of public code is public too. Keep your records, photos and secrets out of Git. You can install locally without a fork, GitHub account, ChatGPT account or paid AI key.

## Run locally yourself

Use Node.js 22.19 or newer and npm in a fresh copy of this project.

```sh
npm run local
```

Visit [Cellar on this computer](http://127.0.0.1:8787). Open the new hidden file `.dev.vars` privately in a text editor and copy just the value after `CELLAR_OWNER_KEY=` into the sign-in form. Save it in a password manager. Leave the terminal running while using the app. Stop with Ctrl+C and restart with `npm start`.

## Inside Cellar

The cellar doors open in a short, silent animation. Tap or press Escape to skip it once your collection is ready. Cellar skips the video when your device requests reduced motion.

- **Photo scans** keep your selected images visible while Cellar works. The bottle and magnifying glass indicate that a scan is in progress. Review the result before adding or opening a bottle.
- **Set up my cellar** guides you through storage, your first bottle and taste preferences. You can skip any step or import your own collection. Try it again from **Settings → Preview setup** without changing your cellar.
- **Cellar** opens to racks and fridges. Start with a rack, a fridge or both. Tap the pencil to resize or delete one. Deleting a rack or fridge moves its bottles to **Waiting for a place** and preserves your inventory. Switch to Bottles to search.
- **Journal** keeps tasting notes and ratings. Use complete backup in Settings to export the records and referenced photos.
- **Plan a gathering** works by hand. With optional AI, describe your menu and revise the pairings and prep schedule in conversation.
- **Sommelier and Help me choose** can use an optional provider key for label recognition, research, recommendations and voice input.

## Guides

[Installation, hosting and upgrades](SETUP.md) · [Agent instructions](AGENTS.md) · [Privacy and reporting](SECURITY.md) · [Technical notes](CONTRIBUTING.md)

Anyone who knows a local or Cloudflare owner key has full access to that installation. Give friends the repository link so they can create their own copies. Never send a working folder that contains your secrets or wine data.

## License and credits

The original project code is available under the [MIT license](LICENSE). The editorial scenes and featured bottle photograph were created with image generation for this project. The outline map uses [Natural Earth public-domain data](https://www.naturalearthdata.com/about/terms-of-use/). Icons come from [Lucide](https://lucide.dev/license). Dependencies retain their respective licenses. Linked wine references, trademarks, and any media you import belong to their respective owners.
