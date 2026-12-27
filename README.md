# Portfolio (Next.js + Decap CMS + Motion)
Content lives in `content/*.json` and is edited at `/admin`. Every save is a Git commit.

## Edit locally (no login needed)
1. `npm i`
2. Terminal A: `npx decap-server`   Terminal B: `npm run dev`
3. Open http://localhost:3000/admin, edit, and save. Files change in `content/` and `public/uploads/`.
4. `git add -A && git commit && git push` to publish.

## Edit on the live site (GitHub login)
1. [Register a GitHub OAuth app](https://github.com/settings/applications/new) for the production domain. Use the portfolio homepage as the homepage URL and append `/api/decap/auth` to its origin for the authorization callback URL.
2. Generate a client secret. In Vercel project settings, add these environment variables for Production only.
   - `CMS_ORIGIN` — the exact HTTPS origin used for admin, e.g. `https://example.com` without a trailing slash.
   - `CMS_GITHUB_CLIENT_ID` — the OAuth app client ID.
   - `CMS_GITHUB_CLIENT_SECRET` — the OAuth app secret. Mark it sensitive and keep it out of Git.
3. Redeploy and sign in at `/admin` on that same domain. The Next.js route handles both the login and callback. It requests GitHub's `public_repo` scope, which covers public repositories your account can write to. Use an account with write access to this portfolio.
