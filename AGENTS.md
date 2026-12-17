# ELXIE UI repository

This is an independent repository. Firmware, the canonical Blocks spec and shared editor sources live in the sibling `../elxie-firmware` checkout. Do not edit shared `public/elxie-blocks/js/{blocks,compiler,assembler,spec.gen}.js` or `public/elxie-blocks/vendor/` directly; change firmware's `blocks/apps/studio/` sources and use its `tools/sync-blocks-editor.mjs` tool. The UI owns its editor HTML, CSS, `js/app.js` and `js/link.js`.

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` for relevant UI changes. Keep local environment values out of Git; `.env.example` may contain names and dummy values only. Do not upgrade dependencies, flash, deploy, commit or push unless requested.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
