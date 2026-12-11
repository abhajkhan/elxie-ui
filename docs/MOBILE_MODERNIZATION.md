# ELXIE mobile modernization — Phase 1 audit and handoff

Status: Phase 1 source audit completed; runtime baseline pending. 
Baseline: main @ d862959a97d0f3f8288a3198a5f26e02e0c93fa2.
Working branch: modernization/mobile-pwa. No changes to main.

## Product constraints
- Mobile phones only; target ages 8–13. Minimal, approachable, not preschool-like.
- Native-like installed PWA; portrait-first, landscape where relevant. Adapt across 320–480 CSS px and short/tall screens; safe areas and keyboard-aware.
- Smooth interaction is a core requirement; target 60 fps on representative supported devices, measure actual frame times and input/BLE latency. Target INP <= 200 ms on supported devices, not a substitute for control latency.
- Preserve current firmware contract, real phone driving, five games, progression, authentication, Blockly and firmware update integration until explicit product decisions authorize changes.
- Reference visual direction: warm light background, navy text, restrained teal/blue accents, rounded cards, friendly headings, simple instructions, product-consistent art. Final tokens, illustration and typography pending Phase 3. Do not copy prototype simulation into production.

## Source inventory
- Next.js App Router + React 19 + Tailwind 4; Clerk auth/proxy and MongoDB server routes for user sync, progress read/seed/submit. Server code cannot simply be moved to a Vite browser bundle.
- Shell: app/layout.tsx, components/AppShell.tsx, AppHeader, BottomNav, SubPageHeader, BluetoothConnectionGate, BluetoothNotificationBanner.
- Screens: auth, HomeDashboard (pet, trust, challenge carousel), RC/free ride (ControlPanel, JoystickController, ColorWheelModal), playground catalog, mode/training/level/challenge routes, settings, firmware. /profile redirects to /settings.
- Game runtimes: ColorQuest, ReflexDash, EchoMemory, DrivingPro, DirectionInvert (inverted_drive), shared useGameSession and dynamic registry; full-screen driving overlays. Elxie Blocks iframe uses shared BLE VM channel and separate CSS/JS under public/elxie-blocks.
- State: BleContext -> ProtocolClient -> transport; progressStore and useProgressSummaries; backend progress/user API and game catalog. BLE actions and protocol must remain compatible.
- PWA: manifest, service worker registration, public/sw.js, app icons and viewport metadata.

## Prioritized findings (static evidence, not measured defects)
| ID | Priority | Evidence | Action |
|---|---|---|---|
| A01 | P1 | AppShell mounts fixed AppHeader and banner; SubPageHeader also fixed at top on nested pages, and individual screens hard-code top padding; RC uses calculated 100dvh with overflow-hidden. | One route-aware shell; single header and layout ownership, safe areas, fit/scroll policy for compact screens. Verify overlap and clipping on device. |
| A02 | P1 | globals.css dark tokens, Arial body; layout loads Geist variables. Hardcoded text-white/bg-black classes across dashboard, games, auth, cards; Blockly has independent orange/gray palette. | Semantic tokens, real font application, shared primitives and route-by-route contrast review. Preserve gameplay signal colors and LED values. |
| A03 | P1 | BleContext.tsx provider exposes telemetry, lastMessage, game events, connection and actions in one value; even navigation consumers subscribe to all context updates. | Profile; separate stable commands, connection and fine-grained telemetry/event subscriptions. No dropped protocol events or timing changes. |
| A04 | P1 | JoystickController already uses pointer capture, release/cancel and requestAnimationFrame; it measures bounds and updates React direction per processed move. Cleanup shown cancels RAF. | Preserve existing behavior; profile layout reads and command frequency; verify stop on cancel, lost capture, unmount, background, disconnect and control-owner changes; firmware failsafe validation. |
| A05 | P1 | public/sw.js precaches protected pages and caches successful navigations; auth/API exclusions don't prevent cached personalized page responses or redirect caching. Activation deletes all other named caches and immediately claims clients. | Avoid caching authenticated HTML/API or personal data; same-origin asset allowlist, versioned owned caches, explicit offline page, safe update lifecycle, account-switch checks. |
| A06 | P1 | ServiceWorkerRegister waits for window load without readyState check or listener cleanup. Manifest portrait-only and dark theme; layout disables zoom. | Reliable registration/update, appropriate orientation and theme, dedicated maskable icon verification, accessible zoom and install UX. |
| A07 | P2 | Eight large UI PNGs in public are roughly 0.6–0.73 MB each (battery/check/cross/happy/heart/sad/sleep/star), warning and wifi also large; HomeDashboard uses next/image. | Audit actual network payload; responsive optimized WebP/AVIF or SVG where suitable. Do not assume raw asset size equals transferred bytes. |
| A08 | P2 | Dashboard 768 lines; ControlPanel 527; five challenge pages 430–918 lines; timers, overlays, hardcoded visual classes. Dynamic game registry already lazy-loads challenges. | Preserve lazy routes; split visual/presentation primitives and isolate stateful behavior; measure before further optimization. |
| A09 | P1 | Playground comments out Blocks lock prop; blocks page hardcodes unlocked=true. | Preserve current intentional behavior until team confirms gating policy. Do not silently re-enable. |
| A10 | P2 | package.json test script covers colourQuest.test.ts only; no device/browser test evidence in this audit. | Add regression and viewport tests; record build/lint/typecheck, performance baselines and physical BLE results. |
| A11 | P1 | Existing Web Bluetooth transport and protected server-backed app. | Verify target browser support and standalone PWA behavior, especially iOS; do not claim full mobile BLE compatibility. Evaluate native bridge if required. |
| A12 | P1 | Prototype introduces parent setup, child profiles/cards, adventures and journal; prototype explicitly puts driving on physical remote and simulates connectivity/progress. | Treat as visual reference only. Retain current phone control and game flows. Confirm product roadmap before any workflow change; press-and-hold alone is not parental authorization. |

## Architecture candidates (decision pending Phase 2)
A: Keep Next.js, retain same-origin API and Clerk, optimize client boundaries and render subscriptions. Lowest migration risk; measure baseline first.
B: React/Vite SPA with separate protected API (including Clerk verification, MongoDB server only), explicit routing/PWA and deployment migration. Compare measurable benefit versus refactor risk, offline and auth implications. No framework migration before decision.

## Acceptance and baseline plan
- Test 320x568, 360x640, 375x667, 390x844, 412x915, 430x932, 480x800 CSS px; portrait, applicable landscape, Android Chrome installed and browser modes; iOS UI fallback and BLE capability separately.
- Verify no clipping, horizontal overflow, duplicated headers, nav overlap; 48px primary touch targets, contrast, focus, reduced motion, accessible zoom.
- Baseline production build, lint, typecheck, unit tests, route payload, cold/warm launch, React profiler under representative telemetry, frame times during joystick, input-to-command/ack latency, memory over sustained use. No numeric performance claim until measured.
- BLE regression: connect/handshake, disconnect/reconnect, telemetry, RC stop paths, five games, progress/result sync and Blocks VM. Physical robot testing is required for safety and firmware behavior.
- PWA: install, offline startup/degraded state, account changes and cache privacy, update while idle, resume/reconnect, browser back and keyboard.
- Confirm prototype scope, target Android/iOS policy, and brand asset permissions before adding product art or prototype assets to public repo.

## Roadmap / status
1. Static audit: done (this document); runtime baseline pending.
2. Architecture decision, baseline and performance plan: next.
3. Design system and primitives.
4. Route-aware mobile shell and PWA foundation.
5. Dashboard, connectivity, robot controls and settings.
6. Games, learning screens and Blockly.
7. Performance and accessibility tuning.
8. Device/firmware regression, production testing and deployment.

## Handoff
Read this file first in future sessions. Keep main untouched; commit each phase separately to the working branch; update this file with decisions, commit IDs and evidence. No production code was changed in Phase 1. No browser screenshot, build, physical device or performance baseline was executed during this source audit. Prototype and product photos were inspected as references but are not committed to the public repository.
