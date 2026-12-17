# ELXIE UI repository

This is an independent repository. Firmware, the canonical Blocks spec and shared editor sources live in the sibling `../elxie-firmware` checkout. Do not edit shared `public/elxie-blocks/js/{blocks,compiler,assembler,spec.gen}.js` or `public/elxie-blocks/vendor/` directly; change firmware's `blocks/apps/studio/` sources and use its `tools/sync-blocks-editor.mjs` tool. The UI owns its editor HTML, CSS, `js/app.js` and `js/link.js`.

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` for relevant UI changes. Keep local environment values out of Git; `.env.example` may contain names and dummy values only. Do not upgrade dependencies, flash, deploy, commit or push unless requested.

## Product architecture

- Follow the common workspace `../AGENTS.md` and the approved documents in `../docs/`.
- Read the relevant sections of `ELXIE_CORE.md`, `ARCHITECTURE.md`, `PROTOCOLS.md` and `IMPLEMENTATION_PLAN.md` before implementing a task.
- Prioritize Milestone 1. Preserve working implementations and refactor incrementally.
- Do not introduce architectural changes or expand task scope without approval.

## Application boundaries

- Separate presentation, feature logic, domain logic, services and server-side responsibilities.
- React components must not directly access BLE characteristics, serialize protocol messages or access databases.
- Use a common device client interface for real hardware and simulation.
- Reuse existing components, visual assets and design tokens.
- Introduce additional dependencies only when justified and approved.

## State ownership and synchronization

- The robot is authoritative for physical gameplay, mission results, stars, unlocks, pet score and executable programs.
- The backend owns accounts, robot ownership and child identity.
- The selected app profile and active robot profile are distinct states.
- Never fabricate gameplay completion or overwrite authoritative robot progress.
- Synchronization must be idempotent, revision-aware and resilient to connection loss.
- Clearly distinguish cached, stale, unavailable and live device data.

## Communication and safety

- Consume versioned communication contracts from the firmware repository.
- Never independently change protocol semantics, message schemas or opcode definitions.
- Connecting to the robot or opening the editor must not automatically acquire motion control or change robot activity.
- Joystick control must respect authorized motion sessions and robot-enforced leases.
- Uploading a program must not automatically execute it.

## Security and environments

- Enforce account, profile and robot ownership authorization on the server.
- Keep simulation, hardware development and production environments isolated.
- Never synchronize simulated progress into real child records.
- Production builds must not expose developer bypasses.
- UI restrictions are not substitutes for firmware or server authorization.

## Task completion

- Work within the assigned task and its acceptance criteria in `IMPLEMENTATION_PLAN.md`.
- Run relevant automated checks and report actual results.
- Explicitly identify hardware-dependent or integration behaviour that remains untested.
- Update affected documentation and contracts where required.
- Avoid unrelated refactoring.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
