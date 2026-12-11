# ELXIE mobile modernization — Phase 1 audit and handoff

Status: Phases 1–6 audit, architecture, design system, shell/PWA, core screens and game UI modernization implemented (Blockly integration explicitly deferred); runtime verification pending. 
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
2. Architecture decision and performance plan: done; runtime baseline pending.
3. Design system and primitives: implemented; visual/build verification pending.
4. Route-aware mobile shell and PWA foundation: implemented; verification pending.
5. Dashboard, connectivity, robot controls and settings: implemented; device verification pending.
6. Games and learning screens: implemented; Blockly standalone integration deferred by user.
7. Performance and accessibility tuning: next.
8. Device/firmware regression, production testing and deployment.

## Handoff
Read this file first in future sessions. Keep main untouched; commit each phase separately to the working branch; update this file with decisions, commit IDs and evidence. No production code was changed in Phase 1. No browser screenshot, build, physical device or performance baseline was executed during this source audit. Prototype and product photos were inspected as references but are not committed to the public repository.

## Phase 2 — architecture decision (accepted working direction)

### ADR-001: Keep Next.js; optimize React, not the framework
Retain Next.js App Router, React 19, TypeScript, Tailwind 4, Clerk, MongoDB server routes and Vercel. Existing APIs and auth are same-origin; a Vite SPA would require separate API hosting/auth verification, route migration and independent PWA integration, with no demonstrated rendering gain. Revisit only if measured bottlenecks attributable to Next.js or a separately approved native/SPA product requirement justify the migration. Do not introduce a new state library before a measured need.

### Client architecture
- Server boundary: auth, user/progress APIs, database access and secrets stay server-only. Client islands own BLE, interactive controls and game presentation. Keep existing dynamic challenge registry; Blockly remains on-demand iframe with existing VM bridge and independently themed assets.
- BLE connection owner: exactly one ProtocolClient/transport per active app session. Keep existing JSON protocol, handshake, subscriptions, command acknowledgment and VM channel contracts; no change to firmware behavior.
- State boundary: stable commands/actions and connection snapshot separate from fast-changing telemetry and ordered game events. Introduce a provider-owned external store with cached immutable snapshots and narrow hooks using React useSyncExternalStore (or split contexts for slow-changing slices). SSR snapshot must be stable and disconnected; instantiate per provider, not a mutable server singleton. Migrate consumers incrementally; compatibility hook temporary. App header/nav only subscribe to what they display; telemetry widgets subscribe to their own field(s). No prop-wide subscriptions in unrelated screens.
- Distinguish latest-value display telemetry from discrete touch, obstacle transitions, game feedback/results, ACKs and sync events. Do not throttle/drop events required by gameplay/trust/safety. Coalesce presentation snapshots only where safe; measure render counts. Preserve sequencing and reconnect reset semantics, including current useGameSession baseline/message behavior until tests permit replacement.
- Input: keep pointer capture + RAF already present; use transforms for joystick visual feedback; measure input-to-write latency and queue depth. transport.ts has a shared GATT write queue and drops oldest app entries when over 16 (VM writes protected). Investigate safety/control ordering: only coalesce explicitly replaceable movement commands, never blindly drop stop, game, ack or VM commands. Do not change queue until protocol and firmware behavior are validated. Verify release, pointercancel, lost capture, navigation, background and disconnect; frontend cannot guarantee a stop after link loss, so verify firmware watchdog/failsafe on hardware.
- Progress: retain existing APIs and result semantics; audit localStorage account isolation and sync failures; introduce per-user cache only after migration/identity policy. Never silently mark unsynced results as saved; avoid new child-data collection pending product approval.

### PWA architecture
- Route-aware shell with one header and bottom-nav owner; normal page scroll vs dedicated full-screen control/game/editor layout; safe areas, keyboard, dynamic viewport, orientation and reduced motion. Keep child-facing copy simple and existing controls functional.
- Next manifest + service worker; cache only explicit same-origin public static assets and immutable versioned chunks. No protected HTML, RSC/auth/API responses, personalized data or firmware updater navigation in cache. Dedicated generic offline fallback, not cached signed-in home. Offline startup means safe app fallback; signed-in offline gameplay is a separate capability to validate, not promised.
- Scoped versioned caches; remove only owned obsolete caches. Register reliably after mount (including after load); user-controlled updates when idle, never interrupt active driving/game/VM upload. Handle account changes, storage cleanup and old unsafe cache migration explicitly.
- Android Chrome first for full BLE functionality; HTTPS and user-initiated chooser. Feature detect unsupported browsers and provide clear guidance. iOS Safari/PWA BLE is not supported by standard Web Bluetooth; native BLE bridge/wrapper only if product requires iOS control. No automatic reconnect claim; verify resume, reconnect and permissions on actual hardware.

### Baseline evidence and measurement protocol
- Baseline main commit d862959a97d0f3f8288a3198a5f26e02e0c93fa2 has successful Vercel deployment status (GitHub commit status); deployment success is not evidence of device performance, security or test coverage.
- GitHub Actions API returned zero existing runs. Local environment Node v22.16.0/npm 10.9.2; attempted git ls-remote but DNS to github.com failed. Cannot install/build/profile here; no tests claimed passed.
- Baseline commands on a networked checkout: npm ci; npm run lint; npm test; npx next typegen && npx tsc --noEmit; npm run build (with configured Clerk/MongoDB environment as required); npm start. Record each command independently and retain existing failures as baseline, not regressions. Use production or equivalent preview for device profiling.
- Run viewport/interaction matrix from Phase 1; record device/browser/OS/build SHA, cold/warm startup, transferred JS and assets, INP and LCP, dropped frames/long tasks, profiler commits for stable vs telemetry components, input-to-GATT write and ack where supported (median/p95), queue depth, sustained-use memory. No invented measurements. Suggested targets: 60fps on representative devices, p75 INP <=200ms, p75 LCP <=2.5s; BLE thresholds require firmware/device measurements. Compare before/after on same device/conditions, at least 5 repeated runs for lab metrics; separate real-user percentile targets from lab samples.
- Test real movement with controlled safe space, supervision and accessible stop; verify disconnected/unsupported/handshake pending states do not enable motion. Exercise game results, VM upload, authentication and account isolation. Build/lint/typecheck/tests, viewport visual checks and physical BLE evidence are release gates.

### References
- https://react.dev/reference/react/useSyncExternalStore
- https://nextjs.org/docs/app/guides/progressive-web-apps
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API

### Status / next
Phase 2 architecture decision complete; baseline execution remains pending due network and hardware constraints. Next Phase 3: define accessible semantic light theme, typography, iconography, spacing, components and design samples; preserve gameplay semantics. No runtime code changes yet.

## Phase 3 — design system foundation

Implemented scoped light theme in app/elxie-design.css and reusable React primitives in components/ui/primitives.tsx (Button, ButtonLink, IconButton, Card, StatusPill, SectionHeading, ProgressBar). Existing production screens still use the legacy dark theme; the new CSS is opt-in via .elxie-theme. This avoids converting global colors while hardcoded white text remains. The authenticated /design-system route is an isolated, unlinked interactive sample gallery with no robot commands; remove or restrict it before release. Fredoka and Nunito follow the reference, using route-scoped Next font loading; actual font rendering/build must be checked.

Visual decisions: reference ivory #F7F3EA, navy #172B40, teal #4D9C91, coral #E88F79, amber #E8B65E; product-inspired blue #159DD8 is provisional. Navy is the primary action and dark teal #276D65 the secondary action; muted text #536171 and darker semantic status colors improve contrast. Decorative teal is not a text/background pair for small text. Use 4/8/12/16/24/32 spacing, 12–24px radii, 16px body, 14px secondary copy, responsive heading sizes, 48px primary touch targets, single-column grid fallback below 360px, visible keyboard focus and reduced-motion support. Keep LED/game signal colors semantically separate. No reference images/assets published.

Added lib/ui/designTokens.test.ts and included it in npm test to check semantic contrast, target size declaration and reduced motion. Independently evaluated all 21 declared normal-text color pairs and 4 outline pairs against the committed CSS; all meet the declared thresholds. Target-size and reduced-motion declarations are present. Full test runner remains unexecuted. Static checks are not a substitute for accessibility/viewport testing. Network access to clone/install is unavailable in this environment; Next bundled agent docs are unavailable. Used established repo imports/conventions; build, lint, typecheck, full npm test and visual verification remain pending. Existing app viewport zoom setting and PWA issues are Phase 4 tasks.

Next: migrate route-aware shell and safe-area layout, load fonts at the appropriate shared boundary, implement PWA safe caching/update lifecycle and migrate only verified routes to light theme. Retain old screens' contrast during incremental conversion.

## Phase 4 — mobile shell and PWA foundation
- Route classification prevents duplicate top headers: root tabs get AppHeader, nested game/RC pages use SubPageHeader, auth/firmware/Blockly/design preview own layout. Shared safe-area offsets replace old route padding. Old fixed Bluetooth banner no longer mounted; headers provide connection entry. Navigation retains Home/Playground/Settings. Light chrome and dark legacy content are intentional during migration. RC page reserves scrollable space for short screens; physical reachability remains unverified.
- Shared Fredoka/Nunito, zoom restored, battery/account UI preserved, clear connection state and 48px primary targets. Native dialog checks secure context and Web Bluetooth support; shows connection errors. No protocol/input semantics changed.
- PWA manifest stable ID/scope, standalone, orientation any, ivory theme; removed unverified maskable declaration. Existing icons retained. Service worker production registration immediately on mount, caches only allowlisted public assets and Next static chunks; navigations network-first with generic offline fallback, no authenticated HTML/RSC/API cache. Only owned caches and known legacy cache are removed on activation. No forced skipWaiting, claim or reload; waiting updates activate once controlled app tabs/windows close. Legacy cache exists until new worker activates. Native browser install menu; custom install/update UX and signed-in offline play not implemented.
- Added shell route tests and mocked service worker tests to npm test. Full build/lint/typecheck/test cannot run locally: git ls-remote DNS failure confirmed. Browser, auth hydration, native dialog, small-height RC and hardware verification pending. No user data added.
- Next Phase 5: migrate dashboard, free ride/ControlPanel and settings to light components, improve control reachability and retain hardware behavior.

### Phase 4 validation
- Implementation commits: 4bf20ce (PWA), 0eca6c3 (shell).
- Copied committed service worker and test source into isolated local runtime and verified Git blob SHAs; Node 22 experimental type stripping ran all four mocked SW tests successfully. Verified shellRoutes.ts blob SHA and all 13 route classification assertions using Node. Full npm test suite, build, lint, typecheck and real browser/robot tests remain pending locally.
- GitHub Vercel status for 0eca6c3 at time of audit: success; this is not evidence of physical BLE or PWA installability. Before updating an installed app, close all controlled windows/tabs so the waiting SW can activate and purge the known legacy cache.

## Phase 5 — core screen redesign
- f02dbdf: Home and Settings rebuilt using light semantic tokens and primitives. Existing face images/thresholds and trust state retained; neutral child-facing copy avoids emotional pressure. Native dialogs for trust and fullscreen pet view. Four activity entry points (free ride, challenges, programs, robot lights); direct Programs link follows current unlocked policy. No product photo or prototype asset published.
- Home progress reads existing per-game local progress and calls fetchAndSyncProgress for all five supported games. Uses existing calculateGameProgress and stars; manual navigation replaces 4.5-second auto-rotation, avoids invented placeholder game results. Games played summary counts games with at least one completed (starred) level; cached/merged values are not proof of remote persistence.
- Settings retains account/avatar, existing local cache cleanup at sign-out, connection/disconnect and firmware updater link. Connection uses the shared capability-aware dialog rather than directly bypassing it.
- 60f1703: Free ride has a dedicated opt-in companion presentation with steering-first layout, explicit obstacle alerts, heading/distance and four sensor readings, lights, honk and performance toggle. Light joystick appearance uses the existing pointer handlers. Responsive portrait scroll and landscape grid; no fixed-height clipping container in the free ride page. Existing compact training/challenge presentation stays untouched. LED wheel uses a native dialog, responsive canvas, pointer capture, cancellation and labelled presets; live RGB send semantics preserved.
- Source comparison verified byte-for-byte identical movement/action handlers, joystick pointer handlers, preset RGB values and legacy ControlPanel render markup. Protocol, firmware, scoring, and database code unchanged. Vercel reported successful preview deployments for both implementation commits (f02dbdf and 60f1703).
- Build deployment success does not establish physical movement safety, actual joystick latency or layout quality. Full lint/test suite, visual checks on 320–480px phones and real robot testing still pending; release/cancel/visibility/failsafe and BLE queue issues deferred to dedicated performance/safety regression phase. No measured 60 FPS claim.
- Next Phase 6: migrate Playground, mode/training/level cards, all five challenge UIs, shared results/overlays and Blockly theme. Maintain existing gameplay and protocol contracts; do not invent new missions.

## Phase 6 — game UI modernization (Blockly excluded)
- User explicitly requested leaving standalone Blockly app unchanged; integrating it into React requires separate careful planning. Do not migrate, rewrite, restyle or change its VM bridge, assets, iframe route or unlock policy in the current modernization. Only the existing entry card is presented alongside the new Playground cards.
- 5cca4c2: redesigned Playground catalog, game hub, training instructions, level selection, unavailable screens and shared results. New GamePage, GameUnavailable and GameStars primitives; use existing catalog, progress, unlock and runtime routing. Removed card animation timers and hidden-on-mount styling. Result modal no longer labels every game Colour Quest; score, stars, replay/next/back callbacks and unlock conditions retained. New native dialog close action invokes existing back-to-levels callback. 320px single-column level fallback, readable labels, shared touch targets.
- ee022e9: scoped navy live-game arena on all five challenge pages and both driving overlays (intentional contrast with ivory browsing screens). Shared typography, borders, spacing, focus, selected legacy palette tokens and readable secondary text; larger overlay close targets, reduced motion, and safe-area-aware scroll offsets. Actual signal colors/mapping data and timers are retained; no gameplay behavior intentionally changed. Short-height driving overlay permits scrolling rather than forcing clipping; real-device control reachability/safety remains a required test.
- Compared recursive trees before/after: no changes to public/elxie-blocks, ElxieBlocksFrame, Blockly route, blocksUnlock, BLE, game registry/session, protocol types, catalog or APIs. Compared all seven live game/overlay source files against expected presentation-only string transformations; all seven matched. Vercel catalog commit success; live game commit status at check: success. Full test runner/lint, browser screenshots, device/game timing and physical robot verification remain pending; no frame-rate claim. Auth screens and firmware updater still need a separate appearance review; firmware integration unchanged.
- Next Phase 7: isolate BLE subscriptions and rendering; audit movement stop lifecycle and write queue, account isolation, performance and accessibility. Keep Blockly bridge unchanged; if needed plan Blockly integration as separate future work, not automatic migration.
