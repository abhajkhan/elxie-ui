# ELXIE CORE

**Version:** 0.1 · **Status:** Draft for team review · **Date:** 2026-12-16  
**Product:** Elxie — Elxtron Labs  
**Audience:** Developers, product team and AI coding agents

## 1. Purpose and product vision

Elxie is a smart physical toy robot intended to develop children's engineering curiosity through driving, sequencing, prediction, debugging, sensing and building. The current product description targets ages 5–12. Elxie comprises a two-wheel ESP32-S3 robot with an OLED face, lights, sound, touch and other sensors, a physical card reader, an ESP8266 hand remote and a companion application.

**The robot runs the play; the app keeps the record and enables selected additional experiences.** Minimize dependence on the phone. Physical play, discovery and experimentation take precedence over screen time. Encourage retries without punishment, racing, daily targets or pressure to continue playing.

The immediate objective is a reliable, functional investor demonstration, not a finished consumer product. Build the Android web application quickly while establishing a maintainable firmware foundation suitable for future product development. A native mobile application is planned for a later product stage.

This document specifies product behavior and scope. It does not approve a detailed architecture, wire protocol, storage schema or repository migration.

## 2. Delivery scope

| Capability | Milestone 1 | Later phases |
|---|---|---|
| Core foundation | Parent setup, pairing, profiles/cards, offline persistence, sync, Free Ride, telemetry, pet score, robot personality | Refinement and product hardening |
| Adventure 1 — Hello, ELXIE! | All four missions and Feed Me unlock | Refinement |
| Adventure 2 — Card Magic | All six missions; physical card programming; optional app bonus in 2.6 | Refinement |
| Adventure 3 — ELXIE Can See! | Locked preview only, if shown | Five missions and miniature IF/THEN editor |
| Adventure 4 — Road Builders | Locked preview only, if shown | Seven missions, road building and Licence |
| Full block coding | Locked | After ELXIE Licence |
| Weekly challenges | Low priority; may be deferred | Home section and parent controls |
| Native mobile app / iOS | Out of scope | Future product stage |
| Multiple robots per account | Out of scope | Future capability |

Milestone 1 contains 10 playable missions with up to 30 stars. The complete curriculum contains 22 missions and 66 stars. Deliver incrementally; each completed increment should be integrated and demonstrable. No investor deadline has been specified.

## 3. Parent setup, profiles and ownership

- Google Sign-In is required for parent accounts; provider selection is pending audit.
- One robot per parent account initially; avoid assumptions that prevent future multi-robot support.
- Up to two children per parent account, with independent progress, stars, unlocks, saved programs and pet scores.
- Present two profile slots; selecting an unused slot allows the parent to enter the child's name and link a physical profile card. A card is mandatory even for a single child.
- Proposed onboarding sequence: sign in, connect robot, create child and prompt insertion of the physical card, confirm linking, enter child experience. Exact pairing/linking mechanics remain open.
- Profile avatars and colors match the physical cards (prototype: A/Owl and B/Turtle). The child profile chooser appears on app launch, even with one child.
- Inserting a linked profile card selects the corresponding child on the robot. Remember the last active profile across power cycles and automatically use it when no new card is inserted. When connected, the app opens the robot’s active child on initial state and shows a popup and opens the corresponding child after a committed card change. An unknown or absent active profile never selects a default child.
- Behavior before any profile has ever been linked, unknown cards, re-linking, profile removal and ownership transfer require explicit design decisions. Do not silently erase or transfer another child's data.

## 4. Companion application

Target Android PWA using Next.js, React and Web Bluetooth. The web app is an investor-facing implementation, not the final mobile app. Keep device communication independent of UI and authentication technologies.

### Child experience

Four navigation destinations: Home, Adventure, Programs and Journal. No dedicated Free Play navigation tab/page. Use the HTML prototype as the UX reference except where superseded here.

- **Home:** active child, robot connection, robot and remote battery readings when available, pet score, next mission, Free Ride entry. Weekly challenges may later appear as a Home section.
- **Adventure:** world map, mission introductions, physical setup, learning goals, star goals, progress, locked adventures and surprise unlocks. Robot-led activities wait for real robot results in connected operation; never manufacture completion.
- **Programs:** show relevant program experiences as unlocked. Mission 2.6 permits a limited card-to-block edit/send/run bonus; Adventure 3 introduces a separate miniature IF/THEN editor. Full unrestricted block editor unlocks only after the Licence. The full editor implementation is pending audit.
- **Journal:** mission stamps, discoveries and Licence when earned; no extra achievement system beyond the defined stars and rewards.

### Free Ride control panel

Accessible from Home, independent of mission progression. Provide app joystick driving, buzzer/honk control, LED color wheel and available sensor/hardware readings for use and diagnostics. Display connection and stale/unavailable telemetry states accurately. Remote driving remains available without the app. Control arbitration, timeouts and safe transitions must be designed before real motor integration.

### Grown-ups section

Implement the functional controls represented by the HTML prototype: account logout; robot connection/reconnection/disconnection, battery and last-sync status, manual sync; per-child learning progress, mission/adventure/star totals, recent learning and activity/sync status; add/edit/remove profiles subject to ownership and deletion rules; return to child side. Press-and-hold access is the initial UX candidate; alternatives may be evaluated. It is not an authentication boundary by itself.

Weekly challenge scheduling and the parent option to open all eight belong to the later weekly-challenge feature (low priority for Milestone 1). The prototype's demo advance and reset controls belong only to development/simulation environments. No screen-time limits, streaks, daily targets or play-time limits are required by the prototype.

## 5. Robot, remote and physical gameplay

After one-time setup, all non-app missions must work without a phone or internet. The robot executes physical play, evaluates mission outcomes, handles card input, controls actuators, provides face/light/sound feedback and maintains local player state. The remote provides physical driving input. The app provides setup, progress viewing, optional driving and selected programming experiences.

Free Drive is always unlocked after setup. Waking uses head touch; the Game Guide describes a sleeping face, pet-to-wake prompt and greeting. Head touch also supports petting, confirmation and stopping a run according to context. Card mode becomes available after Adventure 1; rule mode starts at 3.3; My Mission follows the Licence.

### Mission lifecycle and progression

Start → play → robot evaluates → celebrate or encourage retry → replay/advance. No game over. Hints follow the guide: wait, nudge, similar example, never reveal the solution. All missions within an unlocked adventure are available; completing its checkride unlocks the next adventure. A locked challenge card receives playful feedback. One star is sufficient to advance; second star rewards another way, third rewards the mission-specific bonus. Never reward speed or fewer cards. Exact second-star validation and replay accounting require specification; repeated play must not inflate totals beyond three stars per mission.

Rewards include stars, OLED/light/sound celebrations, paper passport marks, Feed Me pouch after Adventure 1, sealed envelope after Adventure 3 and Licence after 4.7. Exact celebration assets and timings remain open.

### Milestone 1 mission acceptance baseline

The Game Guide remains the detailed source for setup, examples, learning goals and bonus conditions. Thresholds and physical measurement calibration are provisional; validate behavior on hardware rather than treating illustrative distances as fixed engineering constants.

| Mission | Completion behavior | Third-star bonus |
|---|---|---|
| 1.1 Zoom Zoom | Detect forward, backward, left, right and stop | Playful spin |
| 1.2 Go & Stop | Five rounds of driving/stopping in response to signals | Three consecutive rounds without a miss |
| 1.3 Park in the Garage | Stop near garage back wall without bump | Park twice |
| 1.4 Special Delivery (checkride) | Drive set distance and stop | Gentle deceleration |
| 2.1 Dance Party | Execute program of at least three cards | Five-card dance |
| 2.2 Mix It Up | Execute reordered program and use Oops | Two different dances |
| 2.3 Find the Cake | End on cake square, three ahead | Happy at end |
| 2.4 Guess Where! | Run secret program; child confirms guess via head touch | Two secret programs |
| 2.5 Catch the Star | End two squares ahead and one left, using at least one turn | Second route |
| 2.6 Dodge the Rock (checkride) | Reach target one ahead and one right without entering rock square one ahead. Second star for executing a fifth celebration card after arrival | Separate optional editor bonus under review in D3B |

Adventure 1 requires no challenge cards or phone. Exact mission initiation is open. Adventure 2 uses challenge cards, a 4×4 grid mat, cutouts and an instruction strip of up to five cards. Instruction cards include Forward, Left, Right, Spin, Beep and Happy; Go executes, Oops removes the last instruction and Clear resets the sequence. The child inserts physical instruction cards into ELXIE in order, then uses Go on the robot. Forward means one grid square; left/right mean a quarter turn in place. Final grid size (20 or 25 cm) and detection/calibration are pending hardware tests. Do not substitute simulated success for physical verification in real-device demonstrations.

### Later curriculum

Adventure 3: Peekaboo!, Freeze!, Teach ELXIE to Stop, Silly Rules, Treasure Guard (checkride). Missions 3.3–3.5 require the app for miniature IF/THEN rule building; earlier missions are physical. Adventure 4: Follow the Line, Round and Round, Build a Road, Road Repair, Too Fast!, Twisty Turn, My Road Trip (checkride). These use line following, speed cards and child-built roads without a phone. The Licence unlocks full block coding, My Mission, new roads and Beat My Program. Weekly challenges are eight challenges; scheduling relative to Licence/setup remains to be reconciled before implementation. See Game Guide for details.

## 6. Pet score and personality

Each child has a separate pet score represented as 0–100%. Petting while idle increases the score; mission activity can increase it. Extended powered-on inactivity decreases it. No decay while switched off. Persist score across power cycles and synchronize it with the app. Pet score is separate from permanent mission progress and must not block learning or unlocks.

Proposed behavior, not yet approved: decay only the active profile; suspend decay during charging/sleep; count meaningful activity rather than every input; use neutral, encouraging feedback without implying the robot suffers when a child leaves. Starting value, increments, decay interval, idle definition, activity eligibility and persistence frequency remain open. Avoid unnecessary flash writes and ensure score stays within bounds.

## 7. Offline state and synchronization

- Robot must preserve each child's mission progress, stars, unlocks, saved programs, pet score, card association and last active profile across normal power cycles without prior app synchronization.
- Robot-originated physical results must be available for later synchronization. App displays last known data and indicates stale/disconnected status; do not treat disconnected as zero battery or zero progress.
- On reconnect, pull mission progress for both authorized linked children in the background. The robot starts vital telemetry automatically after the app finishes the complete local sync. Reconnect and manual sync preserve child identity across switches and retries without losing or double-counting results.
- Proposed ownership: robot authoritative for physical gameplay and current device state; backend authoritative for parent account and profile ownership. Exact reconciliation, identifiers, event ordering, acknowledgements, storage limits and recovery rules belong in architecture/protocol design.
- Saved programs must be executable on the robot without the phone once stored, subject to applicable mode/unlock and safety rules.

## 8. Engineering constraints and development environments

Existing hardware may undergo minor changes. Prioritize functional reliability now; refine measurement accuracy and calibration incrementally. Safety-critical thresholds cannot be deferred merely for demo convenience.

| Environment | Intended use |
|---|---|
| Simulation | UI and domain testing without physical robot; explicit simulated telemetry/results, connection failures, unlock bypasses and disconnected control-panel preview |
| Hardware development | Real robot integration, diagnostics, controlled test hooks and calibration |
| Production/demo | Real product behavior; no developer bypasses or simulated mission completion presented as real |

These three environments are approved; exact flags, tools and build separation are pending design. Development tools must not bypass motor safety.

Engineering baseline: nonblocking control-critical firmware, explicit state transitions, modular hardware interfaces, reusable gameplay logic where justified, documented/versioned communication, safe actuator behavior, isolated child data, secrets excluded from Git, testable app device interface, buildable main branches, reviewed PRs and tests on actual hardware. Do not permit stale commands to cause uncontrolled movement. Arbitration between remote/app/mission/program modes and precise disconnect behavior are pending architecture decisions. Autonomous operation and app-controlled movement must be distinguished.

## 9. Technology and repository direction

| Area | Direction |
|---|---|
| Robot / remote | Existing ESP32-S3 / ESP8266 baseline; minor hardware changes allowed |
| Firmware tooling | PlatformIO; framework choice (Arduino/ESP-IDF) subject to audit |
| Web app | Next.js, React, Android PWA, Web Bluetooth |
| Auth | Google Sign-In required; Clerk or alternative after audit |
| Existing database/deployment | MongoDB and Vercel reported by README; retain if suitable |
| Robot–remote link | Existing ESP-NOW reported by README; audit before changes |
| Programming | Existing Blockly/compiler/runtime to be assessed; no editor migration approved |
| Repository layout | Proposed two repos: elxie-firmware (robot + remote) and elxie-ui (web app); final decision after audit |

Prefer reuse over unnecessary rewrites. If separated, use one canonical versioned device contract, pinned by the UI, with coordinated changes and compatibility tests. Firmware repository is the proposed contract owner; placement of shared Blocks assets is unresolved. Preserve Git history and deployment configurations. No repository migration is authorized by this draft.

## 10. Lean planning and team workflow

Three developers work with Claude Code/Codex. Suggested division: firmware/hardware, application/backend, gameplay/integration across both. Assign actual owners after audit. Integrate frequently and review shared changes together.

Keep five primary planning documents: ELXIE_CORE.md (this document), SYSTEM_AUDIT.md, ARCHITECTURE.md, PROTOCOLS.md and IMPLEMENTATION_PLAN.md. Preserve useful existing hardware, Blocks and factory documentation. AGENTS.md and CLAUDE.md should direct agents to the canonical requirements and relevant contracts.

Workflow: approve core draft → read-only audit → classify retain/refactor/extend/replace/remove/introduce → agree architecture and contracts → plan repository changes and implementation tasks → build integrated milestones. Each task should define scope, dependencies, acceptance checks and affected contracts. Agents must not silently change requirements, shared interfaces or architecture; report assumptions, run relevant checks and update affected documentation. No direct unreviewed merges to main.

## 11. Decisions pending

| Decision | Resolve during |
|---|---|
| Existing code reuse, firmware framework, editor/compiler placement, database/auth provider, repository separation | Technical audit and architecture |
| BLE/remote/program contracts, compatibility, control arbitration, disconnect and emergency stop behavior | Architecture/protocol design before motor integration |
| Profile linking, first boot without a profile, deletion/re-linking, sync conflict handling, local storage and recovery | Architecture/protocol design |
| Pet score starting value, activity rewards, decay, active/inactive profile rules, sleep/charging | Product and architecture design |
| Mission start flows, second-star checks, physical detection thresholds, grid size, edge sensors and celebrations | Gameplay/hardware testing |
| Weekly challenge timing, parent access alternatives, printed Licence | Later feature design |
| Investor demo date, available hardware/card/mat inventory, developer ownership | Team planning |

## 12. Milestone 1 exit criteria

- Parent can sign in with Google, connect a real robot, create/link one or two profiles and access the in-scope grown-ups controls.
- Robot remembers the active profile; switching cards separates progress and pet scores. Power cycling without app sync preserves required state.
- All ten Adventure 1–2 missions can be completed using the robot and physical inputs without the app after setup; checkrides, stars, retry behavior and Feed Me unlock work. The optional 2.6 app bonus can edit, send and execute a limited program when connected.
- Remote and app Free Ride work under approved control/safety rules; battery, sensor readings, buzzer and LED controls work with honest connection status.
- Offline results appear after reconnection without loss or duplicate awards; pet score increases with approved activities and decays only under approved powered-on inactivity rules.
- Android PWA is deployable, child navigation and progress views are usable, later content remains locked, and no development bypasses are exposed in demo/production operation.
- Real hardware integration tests, power-cycle tests, profile isolation, disconnect/motor safety checks and a complete investor demo rehearsal pass. Record known limitations and calibration tolerances.

## 13. Sources and precedence

1. Latest explicit team/user decisions in requirements discovery Rounds 1 and 2 (Dec 16, 2026).
2. `requirement.md` — product/app requirements and preferred technologies.
3. `ELXIE Game Guide From Unboxing to Level 22.md` (Nov 24, 2026) — curriculum and physical gameplay.
4. `ELXIE Companion App Prototype(1).html` — UX and functional reference, simulated account, Bluetooth and sync; not production architecture.
5. `README.md` — reported existing system and repository conventions; not independently audited.

Where sources conflict, latest explicit decisions prevail. In particular: mandatory single-child card replaces the guide's exception; app Free Ride replaces the prototype's no-app-driving rule; four navigation tabs replace dedicated Free Play; full editor unlocks after Licence rather than after Adventure 3; 2.6 app usage is optional. Mission 2.5 uses the Game Guide's left-side target rather than the prototype's differing coordinates. Weekly controls are retained in product scope but deferred with weekly challenges unless the team reprioritizes them.

**Review note:** This is a product draft, not an implementation authorization. No repository was accessed, code audited or hardware tested in preparing it. Proposals and unresolved items require team approval before becoming binding implementation decisions.
