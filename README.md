# unshortly

See where a short link really goes. Web app + Chrome extension, pnpm monorepo.

- `apps/web` - SvelteKit on Cloudflare Workers, Bits UI. Page `/?url=...`, API `GET /api/resolve?url=...`
- `apps/extension` - Chrome MV3 extension, no build step. Redirects clicks on known shorteners to a local page that asks the API and forwards to the destination.

## Develop

    pnpm install
    pnpm dev        # web app on http://localhost:5173
    pnpm test       # resolver unit tests

## Deploy

Production deploys start from GitHub: **Actions → Deploy → Run workflow**. The workflow installs dependencies, runs the unit tests, builds `apps/web`, and deploys the `unshortly` Worker with Wrangler.

Before the first run, add these repository secrets under **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN` — API token with the **Edit Cloudflare Workers** permission, scoped to the account that owns the Worker. Create it on the [Account API tokens](https://dash.cloudflare.com/profile/api-tokens) page.
- `CLOUDFLARE_ACCOUNT_ID` — that account's ID, shown on the Workers overview in the Cloudflare dashboard.

To deploy from a machine that is already logged in with Wrangler:

    pnpm deploy

Then set `BASE` in `apps/extension/resolve.js` to the deployed URL.

## Extension

Chrome does not install an extension from a downloaded zip on its own. A GitHub Release can still be the download: publish a release (for example tag `v0.1.1`) and `.github/workflows/extension-release.yml` attaches `unshortly-chrome.zip`. To build that zip locally: `pnpm package:extension`.

Install the release zip, or the repo copy:

1. Download `unshortly-chrome.zip` from the [releases page](https://github.com/mkl2sn/unshortly/releases) and unzip it. For local development, use the `apps/extension` folder as-is.
2. Open `chrome://extensions`.
3. Turn on Developer mode.
4. Choose **Load unpacked** and select the folder that contains `manifest.json`.

Shorteners are listed once, in `host_permissions` of `manifest.json`. After editing it, reload the extension. `*://*.click.convertkit-mail.com/*` covers ConvertKit click links such as `https://c5e21242.click.convertkit-mail.com/...`.
