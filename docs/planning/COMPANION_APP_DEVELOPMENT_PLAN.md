# ELXIE Companion App: Development Phases and Checklist

**As of:** 2026-12-16
**Full plan (tables, protocol payloads, diagrams):** ELXIE Companion App: Development Plan (Claude doc, ask the project owner for the link)
**Content source:** *ELXIE Game Guide: From Unboxing to Level 22* and the ELXIE Companion App prototype

This file tells a developer what each phase builds and what must be ticked off before the phase is done. Work through the phases in order: 0 → 1 → 2 → 3, then 4, 5 and 6 in parallel, then 7.

---

## Ground rules (apply to every phase)

1. **The robot is the single source of truth for progress.** The app never awards a star; it stores what the robot reports. This reverses §20 of `docs/firmware/Communication_JSON_Contract.md` (amended in Phase 3).
2. **Progress only grows.** Each mission has three earned flags: `c` (finished), `a` (another way), `b` (bonus). Merging is a logical OR.
3. **Every feature works in Test mode.** A feature ships with its simulator support in the same pull request, or it is not done.
4. **Card IDs are opaque strings.** Placeholders until the real reader format arrives:
   - Card A (Owl): `10100101`
   - Card B (Turtle): `01011010`

   Never parse a card ID as a number or rely on its length.
5. **The app does not drive the robot in the child experience.** The joystick (`app/rc-mode`) moves to Test mode diagnostics.
6. **The phone is used only where the Game Guide says:** parent setup, rules in missions 3.3–3.5, the optional 2.6 bonus, block coding after the Licence.

## The two modes

| | Live mode | Test mode |
| --- | --- | --- |
| Robot link | `BleRobotLink` (real robot over BLE) | `SimRobotLink` (simulated robot in the browser) |
| Data | Production MongoDB | Sandbox database `<DB_NAME>_sandbox` (header `x-elxie-mode: test`) |
| Extra UI | None | Simulator panel, amber "TEST MODE" banner, joystick, protocol console |
| Availability | Always | Dev and preview builds; production only with `NEXT_PUBLIC_ENABLE_TEST_MODE=true` and Settings → Developer |

---

## Phase 0: Foundations (Live mode, Test mode, robot link)

**What it does:** puts one `RobotLink` interface between every screen and the robot, so all later phases can be built and tested without hardware. Adds the simulated robot and the sandbox database.

**Tasks**

- [ ] `lib/robot/RobotLink.ts`: interface for connect, disconnect, status, `deviceInfo`, telemetry, inbound events, typed commands
- [ ] `lib/robot/BleRobotLink.ts`: adapter over `lib/ble/protocolClient.ts`, no change to existing messages
- [ ] `lib/robot/sim/SimRobot.ts`: state machine with simulated flash (profiles, mission flags, event log, battery, loaded rule) in `localStorage` key `elxie_sim_robot_v1`
- [ ] `lib/robot/sim/SimRobotLink.ts`: latency setting (default 80 ms) and failure injection
- [ ] `context/RobotModeContext.tsx`: holds `mode`, picks the link, resets state on switch
- [ ] Refactor `context/BleContext.tsx` to use `RobotLink`
- [ ] `lib/api/fetchWithMode.ts` (adds `x-elxie-mode`) and `getDatabase(mode)` in `lib/mongodb.ts`
- [ ] `components/test/SimulatorPanel.tsx` with presets: Fresh unboxing, Mid-Card Magic, Two children, Graduated, Low battery, Offline backlog of 12 events
- [ ] `components/test/ProtocolConsole.tsx`: last 200 messages, export (Live) and replay (Test)
- [ ] Move `app/rc-mode` to Test mode → Diagnostics → Drive
- [ ] Put the current games (`color_quest`, `echo_memory`, `reflex_dash`, `driving_pro`, `inverted_drive`) behind a `legacyGames` flag, off by default

**Simulator controls:** connect or disconnect, fail next connection, latency, send protocol error, reset simulated flash.

**Done when**

- [ ] App runs in Test mode from a clean browser with no robot nearby
- [ ] API test proves Test mode writes never appear in Live mode reads
- [ ] `npm run test` covers `SimRobot` for every inbound type in `types/protocol.ts`

---

## Phase 1: Parent–child architecture

**What it does:** one Clerk parent account owns up to 2 child profiles per robot. Each child is linked to a physical profile card by its `cardId`. The robot remembers the last active child across power cycles.

**Tasks: identity and data**

- [ ] `lib/cards/registry.ts`: `CardId` type, `PROFILE_CARDS` (the two placeholders), `isCardId()` (`/^[01]{8}$/`), `animalFor(cardId)`, unit tests
- [ ] `types/family.ts`: `Parent`, `Child`, `RobotRecord`
- [ ] MongoDB `children` collection: `childId`, `parentId`, `name` (1–14 chars), `cardId`, `robotId`, `robotRegistration` (`pending` | `confirmed`), `createdAt`, `archivedAt`; unique (`parentId`, `cardId`) and (`robotId`, `cardId`), partial on `archivedAt: null`
- [ ] MongoDB `robots` collection: `robotId`, `ownerId`, `name`, `firmware`, `pairedAt`, `lastSeenAt`
- [ ] Single child: Card A assigned automatically

**Tasks: API** (Clerk session, ownership check, `x-elxie-mode` on all)

- [ ] `GET /api/children`
- [ ] `POST /api/children`: rejects invalid `cardId`, duplicate card, third child
- [ ] `PATCH /api/children/[childId]`: rename only
- [ ] `DELETE /api/children/[childId]`: archive
- [ ] `lib/childValidation.ts` with tests

**Tasks: protocol** (add to `types/protocol.ts` and the contract)

- [ ] `profile_list_request` / `profile_list { profiles, activeCardId, activeCardSource }`
- [ ] `profile_register { cardId, slot }` / `profile_registered { cardId, slot, accepted, reason? }`
- [ ] `card_event { kind: "profile", cardId }`

**Tasks: active profile after a restart**

Firmware owns this behaviour; the app follows it.

- [ ] Firmware: on profile card insert, set active profile and write `lastActiveCardId` to flash (only when changed)
- [ ] Firmware: at boot, load `lastActiveCardId` before wake-up; missions before any card insert count for that child
- [ ] Firmware: if the stored card is unregistered or missing, fall back to slot 1; with no registered card, log events with `cardId: null`
- [ ] Firmware: report `activeCardSource` = `inserted` | `restored` | `default` in `profile_list` and `robot_status`
- [ ] Firmware: show the active child's animal on the face at wake-up
- [ ] App: "Who's playing?" pre-selects the child matching `activeCardId` ("ELXIE is set to Meera")
- [ ] App: picking another child shows the insert-your-card banner; no command switches the robot's profile from the app
- [ ] App: synced events are credited by the event's own `cardId`, never by the app's selected child

**Tasks: UI**

- [ ] Parent setup wizard `app/setup`: Welcome → Connect ELXIE → Add your child (scan card or pick A/B) → How your child starts
- [ ] "Who's playing?" as the entry screen after sign-in, even with one child
- [ ] Grown-ups gate: press and hold 1.5 s on every `/parent` route
- [ ] Card mismatch banner
- [ ] Children added offline stay `pending`; `profile_register` sent on next connection

**Simulator controls:** insert Card A, insert Card B, insert custom 8-bit ID, remove card, reject next registration, robot knows an unknown card, power off and on, power cycle after the last child was removed.

**Done when**

- [ ] In Test mode, a parent registers and adds two children by scanning simulated cards; avatars are correct
- [ ] A third child, a duplicate card, `1010010` and `1010010x` are all rejected with a clear message
- [ ] After a simulated reconnect, every `pending` child becomes `confirmed`
- [ ] After a simulated power cycle, the robot reports the last child with `activeCardSource: restored`, the app pre-selects them, and a mission finished before any card insert is credited to them

---

## Phase 2: Robot pairing and telemetry

**What it does:** pairs ELXIE to the parent's account once and always shows robot and remote battery, connection and sync state, with last-known values when the robot is away.

**Pairing order:** `hello` → protocol version check → `device_info` → `POST /api/robots/claim` → register pending children → `profile_list_request` → start sync.

**Tasks**

- [ ] `app/setup/connect`: states Searching, Found, Connecting, Connected, Failed, Retry (chooser opens only on a tap)
- [ ] Old firmware: show "Update ELXIE" (`app/settings/firmware`) and stop
- [ ] `POST /api/robots/claim` (409 if owned by another account), `GET /api/robots/mine`, `PATCH /api/robots/[robotId]`, `DELETE /api/robots/[robotId]`
- [ ] Protocol: `robot_status { battery: { robot, remote?, charging }, state, activeCardId, activeCardSource, unsyncedEvents, firmware }`, sent on connect, every 30 s, and on any change
- [ ] `useRobotStatus()` hook replaces `useBleBattery()`
- [ ] `components/RobotStatusChip.tsx` in `AppHeader`: robot battery, remote battery, connection dot, unsynced count
- [ ] `/parent/robot`: name, `robotId`, firmware, batteries, charging, last seen, last sync, Reconnect, Forget
- [ ] Low battery banner at 20 %; app-side missions blocked at 10 %
- [ ] Last-known status saved to `robots` on connect and every 5 min
- [ ] Unsupported browser notice (iOS Safari, desktop Firefox): cloud progress viewable, pairing needs Android Chrome
- [ ] Full sensor `telemetry` kept for Diagnostics only (via `telemetry_config`)

**Simulator controls:** robot battery, remote battery and "remote off", charging, robot state, old firmware, robot owned by another account, drop connection mid-pairing.

**Done when**

- [ ] All pairing states and both failure paths reachable in Test mode and tested
- [ ] Real robot: app battery within 2 points of the robot's reading, updated within 30 s
- [ ] Robot off: header and robot page show last-known values and "last seen"

---

## Phase 3: Progress sync from robot to app

**What it does:** moves every event in the robot's log to the parent's account so it counts exactly once, even after days offline, repeated delivery, no internet on the phone, or a robot reset.

**Tasks: protocol** (replaces `results_sync` for missions; `results_sync` stays under `legacyGames`)

- [ ] `time_set { epochMs }` after `hello_ack`
- [ ] `progress_sync_request { epoch, sinceSeq }`
- [ ] `progress_events { epoch, events, hasMore, highSeq }`: at most 20 per page, also pushed live
- [ ] `progress_events_ack { epoch, upToSeq }`
- [ ] `progress_snapshot_request { cardId }` / `progress_snapshot { cardId, missions }`
- [ ] `progress_restore { cardId, missions }` (parent-confirmed, after a robot reset only)
- [ ] Event fields: `epoch`, `seq`, `cardId`, `missionId`, `kind` (`complete` | `another` | `bonus` | `milestone`), `milestone`, `robotTime`, `uptimeMs`, `bootCount`
- [ ] Rewrite §20–21 of `docs/firmware/Communication_JSON_Contract.md`

**Tasks: app and server**

- [ ] `lib/sync/outbox.ts`: IndexedDB `elxie_outbox`; acknowledge the robot only after a durable write
- [ ] `lib/sync/robotSync.ts`: sync on connect and when `unsyncedEvents > 0`
- [ ] Upload retry: 5 s, 30 s, 2 min, then on `online` and on app start
- [ ] `POST /api/sync/events`, `POST /api/sync/snapshot`, `GET /api/robots/[robotId]/sync-state`, `POST /api/sync/restore-intent`
- [ ] `progress_events` collection, unique (`robotId`, `epoch`, `seq`)
- [ ] `mission_progress` collection, unique (`robotId`, `cardId`, `missionId`); OR-merge (only set flags that are true)
- [ ] `robots` gets `syncEpoch`, `syncHighSeq`, `lastSyncAt`
- [ ] `lib/progress/merge.ts` with unit tests
- [ ] New epoch: keep the old mirror, offer the parent a restore
- [ ] Unregistered `cardId`: store with `childId: null`, show as unlinked
- [ ] No clock: store `approximateTime: true`, order by `bootCount` and `uptimeMs`
- [ ] Sync badge: Synced · Syncing n of m · Waiting for internet (n) · Waiting for ELXIE
- [ ] Remove trust-level and local level-progress code from `lib/progressStore.ts` once unused

**Simulator controls:** finish mission (child, mission, kind), queue N events offline, send a page twice, never acknowledge, factory reset (new epoch), events from an unregistered card, clock not set, phone offline.

**Done when**

- [ ] Property test: any order and duplication of the same events gives the same mirror
- [ ] 100-event backlog syncs in Test mode across a phone offline/online switch with zero lost or duplicated events
- [ ] Real robot: a mission finished while connected appears in the app within 5 s

---

## Phase 4: Child views (read-only progress)

**What it does:** shows the child the world map, stars and journal from the synced mirror. Missions start and are checked on ELXIE, never in the app.

**Tasks**

- [ ] `data/missions.ts`: 22 missions and 4 adventures from the Game Guide (id, adventure, name, where, checkride, story, job, materials, checks, bonus, learn, 3 hints)
- [ ] `lib/progress/selectors.ts`: `starsFor`, `adventureUnlocked`, `currentMission`, `totals`, with tests
- [ ] Unlock rule mirrored: Adventure n opens when checkride 1.4 / 2.6 / 3.5 has ≥ 1 star; the robot's snapshot wins on disagreement
- [ ] `GET /api/children/[childId]/progress`
- [ ] Child home `/`: greeting, next mission, missions 0–22, stars 0–66, status chip, four doors
- [ ] `/adventure`: zigzag map with gate moments (Feed Me, cards become blocks, envelope, Licence) and the ELXIE marker
- [ ] Mission sheet: what you do, where, what ELXIE checks, stars, hints, "Start it on ELXIE" instructions
- [ ] `/journal`: stamps, discoveries, Licence after 4.7
- [ ] `/free-play`: explanations only, unlocked by milestones
- [ ] Remove every "Start" and "Pretend ELXIE reports" button from child screens (simulator only)
- [ ] Live celebration on a pushed `progress_events` for the active child
- [ ] Waiting-for-sync items show a clock icon
- [ ] Retire `app/playground/*` after the exit checks pass

**Simulator controls:** finish adventure n, push a live mission event, snapshot disagrees with mirror.

**Done when**

- [ ] All screens correct for Fresh unboxing, Mid-Card Magic and Graduated at 320 px and 430 px
- [ ] Test proves the child bundle makes no progress write calls

---

## Phase 5: App-side missions (2.6 bonus, 3.3–3.5)

**What it does:** lets the child build card programs as blocks (2.6 bonus) and IF/THEN rules (3.3–3.5) on the phone. The robot runs and checks them; stars still arrive through sync.

**Tasks**

- [ ] Protocol: `card_program_request` / `card_program`, `program_upload` (max 5 cards from F, L, R, S, B, H), `rule_upload { rule: { if, then }, guard? }`, `rule_loaded` / `program_loaded`, `rule_triggered`
- [ ] `components/missions/RuleBuilder.tsx` and `components/missions/CardBlocks.tsx` (from the prototype)
- [ ] Routes `/mission/2.6/blocks`, `/mission/3.3`, `/mission/3.4`, `/mission/3.5`, open only when the adventure is unlocked
- [ ] 3.3 opens with the child's 2.6 program as blocks
- [ ] Send disabled unless connected, handshake done, battery > 10 %, active card matches the child
- [ ] `programs` collection for drafts (`childId`, `missionId`, `kind`, `content`, `sentAt`)
- [ ] Live reaction panel from `rule_triggered`
- [ ] Rule screen states that ELXIE's safety stop always wins (firmware enforces it)

**Simulator controls:** hand / toy / book in front, pat head, reject rule, guard 1 minute (fast-forward), return a chosen card program.

**Done when**

- [ ] All four flows complete in Test mode with stars only from `progress_events`
- [ ] Real robot: a rule triggers first try in 9 of 10 attempts; a malformed rule is rejected with `INVALID_VALUE`

---

## Phase 6: Parent dashboard and monitoring

**What it does:** gives the parent, behind the press-and-hold gate, robot health, each child's learning, recent activity and anything that needs attention, from any device.

**Tasks**

- [ ] `GET /api/parent/overview` (one round trip)
- [ ] `app/parent/page.tsx`, `app/parent/robot/page.tsx`, `app/parent/children/[childId]/page.tsx`
- [ ] Robot block: batteries, charging, connected or last seen, last sync, Sync now, Reconnect
- [ ] Per child: adventures 0–4, missions 0–22, stars 0–66, current mission, recently learned
- [ ] Activity: last 20 events, "about" for approximate times, waiting-for-sync items
- [ ] Needs attention: unlinked card progress, robot reset restore, pending registration, low battery, old firmware
- [ ] Weekly challenges: one a week after the Licence, "Open all 8 now" toggle
- [ ] Add, rename, remove children
- [ ] Sign out; delete account (children, robot ownership, programs; events after 30 days)
- [ ] No screen time, streaks, daily targets or notifications

**Done when**

- [ ] A device without Web Bluetooth shows the same totals and activity as the paired phone
- [ ] `/api/parent/overview` p95 < 500 ms with 2 children and 1,000 events

---

## Phase 7: After the Licence

**What it does:** opens full block coding, weekly challenges and My Mission, with programs stored on ELXIE so they run without the phone.

**Tasks**

- [ ] Block editor via `components/games/ElxieBlocksFrame.tsx` and `vmChannel`, unlocked by the Licence milestone
- [ ] Protocol: `program_save { slot, name, program }`, `program_list`, `program_delete`
- [ ] `data/weeklyChallenges.ts` (8); schedule starts at the Licence time; robot reports `milestone: "weekly_<n>"`
- [ ] My Mission screen; robot reports `milestone: "my_mission"`
- [ ] Content sync for levels 23+ via `level_definition`; catalogue gains `version`

**Simulator controls:** grant Licence, advance clock one week, save / list / run a stored program, report a weekly challenge done.

**Done when**

- [ ] A saved program runs on the robot with the phone switched off
- [ ] Weekly challenge 2 opens 7 days after the Licence; all 8 open with the parent toggle

---

## Firmware dependencies

| Phase | The robot must provide |
| --- | --- |
| 1 | Card reader events, `profile_list`, `profile_register`, 2 profile slots, last active profile in flash restored at boot, slot 1 fallback, `activeCardSource` |
| 2 | `robot_status` |
| 3 | Event log with `epoch` and `seq` in flash, `time_set`, paged sync, snapshot, `progress_restore` |
| 5 | `card_program`, `program_upload`, `rule_upload`, `rule_triggered`, safety stop over rules |
| 7 | `program_save` / `program_list` / `program_delete`, weekly and My Mission milestones |

The app side of each phase can be finished in Test mode first. A phase is released only when its firmware part passes the shared fixtures in `docs/protocol-fixtures/`.

## Testing

- [ ] Unit: `tsx --test` (existing `npm run test`)
- [ ] Protocol conformance: JSON fixtures in `docs/protocol-fixtures/`, replayed against `SimRobot` and real firmware
- [ ] API: `tsx --test` with `mongodb-memory-server` (new dev dependency)
- [ ] End to end: Playwright in Test mode (new dev dependency), one spec per phase's "Done when" list
- [ ] Hardware: manual checklist in `docs/testing-and-release/RELEASE_READINESS.md`, Android Chrome

## Release gates

- [ ] **Gate A** (after Phase 3): setup, children, telemetry and sync work on a real robot → internal family testing
- [ ] **Gate B** (after Phases 4–6): child and parent views complete, legacy games removed → beta
- [ ] **Gate C** (after Phase 7): post-Licence features → general release

## Open decisions

- [ ] Real card ID format (replaces the 8-bit placeholders)
- [ ] Does the robot report a card's printed animal, or does the app keep a `cardId` → animal table?
- [ ] Block coding unlock: after the Licence (Game Guide) or after Adventure 3 (prototype)
- [ ] Free avatar choice or always the card's animal
- [ ] iOS: browse-only or a native Bluetooth wrapper
- [ ] Test mode in production builds for support staff, or preview builds only
- [ ] Robot ownership transfer: factory reset only, or a release action in the app
