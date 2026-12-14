# unshortly

See where a short link really goes. Paste a URL into the [web app](https://unshortly.com) to see the final destination and every redirect along the way. The Chrome extension resolves links from supported shorteners when you click them and opens the destination automatically.

![The unshortly web app showing the final URL and two-hop redirect chain for the Svelte tutorial](docs/images/web-app.webp)

## Monorepo structure

| Path | What it contains |
| --- | --- |
| [`apps/web`](apps/web) | SvelteKit app with Bits UI, deployed as a Cloudflare Worker. The page at `/` and the JSON endpoint at `GET /api/resolve?url=…` use the same [server-side resolver](apps/web/src/lib/server/resolve.ts). |
| [`apps/extension`](apps/extension) | Chrome Manifest V3 extension written in plain JavaScript and HTML. A service worker redirects supported short links to an extension page, which calls the web app’s API. Chrome loads this directory directly. |
| [`.github/workflows`](.github/workflows) | Separate GitHub Actions workflows for deploying the web app and for packaging the extension and publishing it to GitHub Releases and the Chrome Web Store. |
| [`pnpm-workspace.yaml`](pnpm-workspace.yaml) and [`package.json`](package.json) | Workspace configuration and root commands for development, testing, deployment, and packaging. The web app is a pnpm package. The extension has no build step. |

## Develop locally

Use Node.js 24 and pnpm 11.20.0 to match the tested local setup. Run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:5173](http://localhost:5173) to try the web app. Run `pnpm test` for the resolver and extension manifest tests, or `pnpm build` for a production build.

## Install the Chrome extension

1. Use `apps/extension` from a local clone, or download and unzip `unshortly-chrome.zip` from [GitHub Releases](https://github.com/mkl2sn/unshortly/releases).
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the directory containing `manifest.json`.

When automatic resolution is off, supported short links open an extension page. You can resolve the current link once, enable automatic resolution, or open the original link directly. When you choose to resolve a link, the extension sends it to `https://unshortly.com`. Click the unshortly icon in Chrome’s toolbar to turn automatic resolution off or choose to see the destination before opening it. You can pin the icon from Chrome’s Extensions menu. To test with the local web app, set `BASE` in [`apps/extension/preferences.js`](apps/extension/preferences.js) to `http://localhost:5173` and reload the extension. The manifest lists the supported shorteners under `host_permissions`.

## Deploy the web app

The [Deploy workflow](.github/workflows/deploy.yml) runs tests, builds the app, and deploys the `unshortly` Worker with Wrangler. Add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` under **Settings → Secrets and variables → Actions**. Scope the token to the account that owns the Worker and grant it **Edit Cloudflare Workers** access. Then select **Actions → Deploy → Run workflow**.

If you are already authenticated with Wrangler, you can deploy locally with `pnpm deploy`. For a self-hosted web app, set the extension’s `BASE` to your deployment URL before packaging it. The resolver checks each URL for private IP literals and local hostnames. If you deploy it on a network with private resources, apply network-level restrictions to its outbound requests too.

## Release the Chrome extension

Run `pnpm package:extension` to create `unshortly-chrome.zip` locally. The [extension workflow](.github/workflows/extension-release.yml) attaches the ZIP to each published GitHub release and submits it to the Chrome Web Store. A manual workflow run only makes the ZIP available as an Actions artifact.

### First Chrome Web Store submission

1. Register a Chrome Web Store developer account and enable two-step verification. [Google’s registration guide](https://developer.chrome.com/docs/webstore/register)
2. Upload the ZIP as a new item in the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole). Complete the store listing, including screenshots, and fill out the **Privacy practices** tab. [Google’s publishing guide](https://developer.chrome.com/docs/webstore/publish)
3. Before uploading the extension, deploy the web app with the `POST /api/resolve` endpoint and the completed privacy policy at `https://unshortly.com/privacy`. Verify production log settings and retention before finalizing the policy. Link the policy from the listing. Explain that the extension sends the full short URL, including query parameters, when a user requests resolution or enables automatic resolution. Justify `declarativeNetRequestWithHostAccess`, access to the listed shortener domains, and local `storage` for the preferences, then submit the item for review. [Google’s privacy fields guide](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)

### Publish updates to the Chrome Web Store

Publishing a GitHub release triggers the whole update:

1. Increase `version` in [`apps/extension/manifest.json`](apps/extension/manifest.json) and merge the change. The store rejects an upload whose version is not higher than the published one.
2. Publish a GitHub release whose tag matches the version, for example `v0.1.7` for `0.1.7`. The workflow fails if they differ.
3. The `publish` job uploads the ZIP through the [Chrome Web Store API v2](https://developer.chrome.com/docs/webstore/using-api), waits for the upload to finish, and submits the version for review. Google publishes the update once it passes review, which usually takes a few days.

The job signs in to Google with [Workload Identity Federation](https://github.com/google-github-actions/auth#preferred-direct-workload-identity-federation). GitHub's OIDC token is exchanged for an access token that is valid for one hour, so the repository stores no Google key.

#### One-time setup

1. In a Google Cloud project, enable the **Chrome Web Store API** and the **IAM Service Account Credentials API**, and create a service account. It needs no project roles.
2. In the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole), add the service account’s email under **Account**. A publisher can link one service account. [Google’s service account guide](https://developer.chrome.com/docs/webstore/service-accounts)
3. Create a Workload Identity pool and an OIDC provider that only accepts this repository’s `chrome-web-store` environment, then allow it to impersonate the service account:

   ```sh
   gcloud iam workload-identity-pools create github --location=global --display-name="GitHub Actions"

   gcloud iam workload-identity-pools providers create-oidc unshortly \
     --location=global --workload-identity-pool=github \
     --issuer-uri=https://token.actions.githubusercontent.com \
     --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.environment=assertion.environment" \
     --attribute-condition="assertion.repository == 'mkl2sn/unshortly' && assertion.environment == 'chrome-web-store'"

   gcloud iam service-accounts add-iam-policy-binding SERVICE_ACCOUNT_EMAIL \
     --role=roles/iam.workloadIdentityUser \
     --member="principalSet://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/mkl2sn/unshortly"
   ```

4. In GitHub, create the environment `chrome-web-store` under **Settings → Environments**. Under **Deployment branches and tags**, allow only tags matching `v*`. Add these environment variables. None of them is a secret, but keeping them out of the code lets a fork publish under its own account:

   | Variable | Value |
   | --- | --- |
   | `CHROME_PUBLISHER_ID` | Publisher ID from the Developer Dashboard (**Publisher → Settings**) |
   | `CHROME_EXTENSION_ID` | The extension’s item ID (**Package** tab) |
   | `GCP_SERVICE_ACCOUNT` | The service account’s email |
   | `GCP_WORKLOAD_IDENTITY_PROVIDER` | `projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/unshortly` |

If you change the item’s visibility in the dashboard, publish once manually there. The API cannot publish until you do.

## License

unshortly is licensed under the [MIT License](LICENSE). The bundled [Allo](apps/web/src/lib/assets/Allo-OFL.txt) and [Geist](apps/web/src/lib/assets/Geist-OFL.txt) fonts are licensed under the SIL Open Font License 1.1.
