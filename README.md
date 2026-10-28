# unshortly

See where a short link really goes. Web app + Chrome extension, pnpm monorepo.

- `apps/web` - SvelteKit on Cloudflare Workers, Bits UI. Page `/?url=...`, API `GET /api/resolve?url=...`
- `apps/extension` - Chrome MV3 extension, no build step. Redirects clicks on known shorteners to a local page that asks the API and forwards to the destination.

## Develop

    pnpm install
    pnpm dev        # web app on http://localhost:5173
    pnpm test       # resolver unit tests

## Deploy

    cd apps/web && pnpm build && pnpm exec wrangler deploy

Then set `BASE` in `apps/extension/resolve.js` to the deployed URL.

## Extension

`chrome://extensions` -> Developer mode -> Load unpacked -> `apps/extension`.
Shorteners are listed once, in `host_permissions` of `manifest.json`. After editing it, reload the extension.
