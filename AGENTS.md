<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Local development URL

Run the dev server with `npm run dev`. To open the app in a browser or link to it during local development, use the URL in `NEXT_PUBLIC_SITE_URL` from `.env`, not `localhost`. On this machine that is `https://hiddenmiles.home.entropix.work`.

## UI copy conventions

Do not use `·` (middle dot) as a separator in user-facing text, page copy, browser titles, emails or PDFs. Use a comma, spacing/layout, icons, pills, or an em dash where appropriate. For joined labels use `commaJoin()` and `normalizeDots()` from `src/lib/text.ts`, and normalize any authored content that may still contain `·`.
