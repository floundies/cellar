# Cellar

![A table set for dinner](public/art/evening.webp)

A private wine cellar for one household. Find the bottle behind the other bottles, keep track of what you loved, and plan dinner around the wines you already own.

**You run your own copy.** Get started on a computer with Node.js and npm. A local installation needs no cloud account, AI key, or paid subscription. For access away from home, you can deploy a separate instance in your own Cloudflare account.

## Let an agent set it up

Give a coding agent a checkout of this repository and the following request.

> Read AGENTS.md and SETUP.md. Install Cellar in a new private folder on my computer. Start with local storage, no AI key and zero spending limits. Verify sign-in is required. Give me the local URL and tell me how to find the owner key without showing it in chat. Stop before creating cloud resources or publishing anything.

## Or run it yourself

Use Node.js 22.19 or newer and npm in the project folder.

```sh
npm ci --ignore-scripts
npm run setup
npm start
```

Visit [Cellar on this computer](http://127.0.0.1:8787). Open the new hidden file `.dev.vars` privately in a text editor and copy just the value after `CELLAR_OWNER_KEY=` into the sign-in form. Save it in a password manager. Leave the terminal running while using the app.

- **Add a bottle** by hand or import your own inventory. The collection starts empty.
- **Cellar** opens to racks and fridges. Choose a starter layout or enter your own dimensions. Switch to Bottles to search.
- **Journal** keeps tasting notes and ratings. Use complete backup in Settings to export the records and referenced photos.
- **Plan a gathering** works by hand. With optional AI, describe your menu and revise the pairings and prep schedule in conversation.
- **Sommelier and Help me choose** can use an optional provider key for label recognition, research, recommendations and voice input.

## Guides

[Installation, hosting and upgrades](SETUP.md) · [Agent instructions](AGENTS.md) · [Privacy and reporting](SECURITY.md) · [Technical notes](CONTRIBUTING.md)

This is a single-owner app. Anyone who knows an installation’s owner key has full access. Give friends their own copies with new keys and separate storage. Never send a working folder that contains your secrets or wine data.

## License and credits

The original project code is available under the [MIT license](LICENSE). The bundled editorial scenes were created with image generation for this project. The outline map uses [Natural Earth public-domain data](https://www.naturalearthdata.com/about/terms-of-use/). Icons come from [Lucide](https://lucide.dev/license). Dependencies retain their respective licenses. Linked wine references, trademarks, and any media you import belong to their respective owners.
