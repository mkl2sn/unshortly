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

`chrome://extensions` -> Developer mode -> Load unpacked -> `apps/extension`.
Shorteners are listed once, in `host_permissions` of `manifest.json`. After editing it, reload the extension.
