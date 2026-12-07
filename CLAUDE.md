# Creation Vault Web

Static site (index.html, assets/css, assets/js). Preview with `python3 scripts/serve.py` on http://localhost:5280 (supports HTTP Range so audio can seek; plain `http.server` can't). Port 5173 belongs to the majikkuhando project. Bump the `?v=` query on CSS/JS links in index.html, articles/index.html and dashboard/index.html after editing them.

## Articles and dashboard

- `/articles/<slug>/` pages, `articles/index.json` and article images are written by the hidden `/dashboard/` (keyword gate). On the live site the dashboard commits to `main` through the GitHub API, so `articles/` changes on the remote without this laptop: always `git pull --rebase` before pushing, and never commit test articles made locally (reset `articles/index.json` to `{"articles": []}`).
- `sitemap.xml`: the dashboard rewrites the article entries and the /articles/ lastmod in the same commit whenever the article list changes, and keeps every other entry (homepage, service pages) as it is. Edit those by hand with the real change date; `robots.txt` points to it. Search Console must use the www property (the apex redirects to www).
- `drafts/` holds article drafts saved from the dashboard, AES-GCM encrypted with the dashboard key (the repo is public). The dashboard also keeps drafts in the browser's IndexedDB, so an offline save is sent once the connection returns. Never commit drafts made while testing locally.
- `encryption/` (keyword, vault script, token guide in its README) is gitignored and must never be pushed. The keyword must never appear in tracked files; `dashboard/vault.json` holds only the encrypted check and token.

## Deploy

GitHub Pages from `woycodes/Creation-Vault-Portofolio`, branch `main`, root (custom domain www.creationvault.art). After a change is verified in the preview: commit, `git pull --rebase`, `git push origin main`, then make sure a "pages build and deployment" run starts (`gh run list`; if none or it's stuck in queue, `gh api -X POST repos/woycodes/Creation-Vault-Portofolio/pages/builds`).

## Design rules: antislop

For any UI, copy, accessibility, mobile layout, or code-comment work on this site, load the matching antislop skill from `.claude/skills/` before starting:

- `antislop` (core filter, always)
- `antislop-ui` (color, layout, components, motion)
- `antislop-copywriting` (headlines, CTAs, tone)
- `antislop-human` (contrast, keyboard, focus; includes `contrast-check.py`)
- `antislop-layoutmobile` (responsive layout, tap targets)
- `antislop-code` (code comments)

Follow the core skill's "Two Usage Modes" section to pick during/after mode, and run its Delivery Gate before handing work over.

Brand direction: palette white / #1d2b53 / #ffccaa; pixel logo and the Pixeled font for the brand name; reference feel is antigravity.google.

Source: https://github.com/miqdadbadjuber/anti-slop (MIT). The plugin's contrast MCP server was not installed; only the skill files were copied.
