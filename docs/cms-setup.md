# Content editor setup

The portfolio uses [Sveltia CMS](https://sveltiacms.app/) as a Git-backed editor at `/admin/`. Saving in the CMS commits the updated JSON to `main`; Cloudflare Pages then rebuilds and deploys the site.

This page covers the one-time authentication setup. The CMS content model itself lives in `admin/config.yml`.

## How authentication works

```text
Browser → Sveltia CMS → Sveltia CMS Authenticator (Cloudflare Worker)
        → GitHub App → roshrv27/new-portfolio
```

The authenticator handles the GitHub OAuth exchange. It does not store content; it only returns a short-lived GitHub token to the signed-in browser. Only GitHub accounts with write access to the repository can publish.

## Option A — access token (quick start)

Use this to try the editor before the GitHub App is ready.

1. Open `https://roshrv.pages.dev/admin/`.
2. Select **Sign In Using Access Token**.
3. Create a fine-grained token for `roshrv27/new-portfolio` with:
   - **Repository access:** only `new-portfolio`
   - **Contents:** Read and write
4. Paste the token into the CMS.

The token is stored in that browser only. Revoke it from GitHub settings when it is no longer needed. For regular use, set up the GitHub App flow below.

## Option B — GitHub App + authenticator (recommended)

### 1. Deploy the authenticator Worker

Use the official [Sveltia CMS Authenticator](https://github.com/sveltia/sveltia-cms-auth).

**Dashboard route**

1. Open the [Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/?url=https://github.com/sveltia/sveltia-cms-auth) link.
2. Sign in to Cloudflare if prompted.
3. Deploy the worker. A name such as `roshrv-cms-auth` is clearer than the default.
4. Open the worker in the Cloudflare dashboard and copy its URL, for example:

   ```text
   https://roshrv-cms-auth.your-subdomain.workers.dev
   ```

**Wrangler route**

```bash
git clone https://github.com/sveltia/sveltia-cms-auth.git
cd sveltia-cms-auth
npm install
npx wrangler login
npx wrangler deploy
```

The worker URL is printed after deployment.

### 2. Register a GitHub App

Open the prefilled registration page:

```text
https://github.com/settings/apps/new?name=Ravi+Roshan+Portfolio+CMS&url=https%3A%2F%2Froshrv.pages.dev&webhook_active=false&contents=write
```

If the name is already taken, change it. Then set:

| Field | Value |
| --- | --- |
| GitHub App name | `Ravi Roshan Portfolio CMS` (or another unique name) |
| Homepage URL | `https://roshrv.pages.dev` |
| Redirect URI | `<worker-url>/callback` |
| Expire user authorization tokens | Checked |
| Request user authorization during installation | Unchecked |
| Enable Device Flow | Unchecked |
| Webhook → Active | Unchecked |
| Where can this app be installed | Only on this account |

Repository permissions:

| Permission | Access |
| --- | --- |
| Contents | Read and write |
| Metadata | Read-only (selected automatically) |
| Workflows | No access (only needed if editing `.github/workflows`) |

Create the app, then:

1. Copy the **Client ID**.
2. Select **Credentials** → **New secret** and copy the generated client secret. It is shown only once.
3. Select **Install App**, install it on your account, and choose **Only select repositories** → `new-portfolio`.
4. Confirm the installation has read/write access to repository contents.

### 3. Configure the Worker

In Cloudflare, open the `roshrv-cms-auth` worker → **Settings** → **Runtime variables and secrets**, and add:

| Variable | Value | Secret? |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` | Client ID from the GitHub App | No |
| `GITHUB_CLIENT_SECRET` | Client secret from the GitHub App | Yes |
| `ALLOWED_DOMAINS` | `roshrv.pages.dev` | No |

`ALLOWED_DOMAINS` is strongly recommended. It stops other sites from using your worker and only releases tokens to pages served from your domain. Use a comma-separated list if you also add a custom domain later.

Save and redeploy the worker if the dashboard asks.

### 4. Point the CMS at the Worker

Edit `admin/config.yml`:

```yaml
backend:
  name: github
  repo: roshrv27/new-portfolio
  branch: main
  base_url: https://roshrv-cms-auth.your-subdomain.workers.dev
```

Use the worker URL exactly, without a trailing slash. Commit and push the change.

### 5. Sign in and verify

1. Open `https://roshrv.pages.dev/admin/`.
2. Select **Sign In with GitHub**.
3. Authorise the GitHub App on first use.
4. You should see the **Portfolio** collection with seven entries.
5. Make a small edit and select **Save**.
6. Confirm Sveltia reports a successful commit.
7. Open Cloudflare Pages → `roshrv` → Deployments and confirm the commit builds.
8. Refresh the live site and check the change.

## Local sign-in

If `ALLOWED_DOMAINS` contains only `roshrv.pages.dev`, GitHub sign-in from `localhost` will be rejected. For local CMS testing, either:

- Add `localhost` and `cms.netlify.com` to `ALLOWED_DOMAINS` temporarily, or
- Test the CMS with Sveltia's test backend against seeded content.

Do not deploy a local-only `site_domain` override.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `redirect_uri_mismatch` | The GitHub App's callback URL is not exactly `<worker-url>/callback`. |
| Worker returns `Not Found` | `base_url` points at the wrong worker or has a trailing slash. |
| `Resource not accessible by integration` | The GitHub App is not installed on `new-portfolio`, or lacks Contents write access. |
| Sign-in works but the repository is empty | The app is installed on the wrong repository or account. |
| Save succeeds but the site does not change | Cloudflare Pages is not using `npm run build` and `dist`, or the build failed. |
| CMS shows content validation errors | `admin/config.yml` and the matching JSON file disagree; check the browser console and Sveltia's login-screen errors. |
| Images do not update | The upload must be saved in the CMS and the Cloudflare deployment must succeed. Check `media/` and the build log. |

## Security notes

- The admin page is public but cannot write without a GitHub token.
- `noindex`, `robots.txt` and `_headers` reduce search indexing, but they are not access control.
- The client secret belongs only in the Worker's secret settings. Never commit it to this repository.
- Revoke the GitHub App or worker if the editor is no longer needed.
