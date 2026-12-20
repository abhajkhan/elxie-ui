# ELXIE — System Architecture

Version 0.1 | 2026-12-16 | Approved design decisions; implementation details pending validation

## 1. Scope and authority

Companion to approved ELXIE_CORE v0.1, SYSTEM_AUDIT and PROTOCOLS.md. Product requirements prevail over legacy implementation; approved ADRs below govern design. Examples, candidate directories, timing values and untested implementation choices are not binding APIs. Milestone 1: core foundation and Adventures 1–2 (10 missions, 30 stars), including the optional-for-child 2.6 app bonus. Later: Adventures 3–4, full editor after Licence, weekly challenges, native app and multiple robots. No implementation or repository migration is authorized by this document alone.

## 2. System boundaries

Robot ESP32-S3 (Arduino/PlatformIO) owns physical gameplay, safety, persistent progression, pet score and executable programs. ESP8266 remote reports inputs and status via ESP-NOW. Android Next.js/React/TypeScript PWA uses Web Bluetooth and displays device state, setup, progress and programming. Next.js server APIs, Clerk Google sign-in and MongoDB manage account ownership and synchronized records; Vercel deploys the app. No cloud dependency in physical play after setup. Retain existing stack and VM subject to build verification. Both robot and app are modular monoliths.

```mermaid
flowchart TD
  C[Clerk and MongoDB] <--> S[Next.js server APIs]
  S <-->|HTTPS| A[Android PWA]
  A <-->|BLE JSON and binary Blocks| R[Robot application]
  T[Remote] <-->|ESP-NOW| R
  R --> D[Product domain]
  D --> H[Shared services and safety]
  H --> P[Hardware HAL]
  D <--> L[Persistent local state]
```

| State | Authority |
|---|---|
| Parent authentication | Clerk |
| Account, robot ownership, child identity and approved card association | Backend; durable authorized replica on robot |
| Active physical child, activity, motion ownership, telemetry | Robot (remote supplies its own battery/input) |
| Mission results, stars, unlocks, pet score, saved executable programs | Robot; app/cloud synchronized copies |
| Selected app profile, UI preferences, editable drafts | App; cannot override robot gameplay |

## 3. Repositories

Two independent repositories. Firmware owns canonical device contracts and Blocks language artifacts; UI pins released versions and verifies fixtures. Preserve history, existing working implementations, factory/testbench tools and deployment configuration. Verify latest UI Git provenance before migration. Do not assume the audit snapshot is a valid Git checkout. No third contract repo or package registry needed initially.

Candidate layout (adapt existing files incrementally):

```text
elxie-firmware/                 elxie-ui/
  firmware/robot/                app/ (routes and APIs)
  firmware/remote/               components/
  firmware/testbench/            features/
  blocks/                        domain/
  contracts/                     services/
  tools/                         server/
  docs/                          contracts/ (pinned)
  .github/                       public/ (editor assets)
  AGENTS.md, CLAUDE.md, README    tests/, docs/, .github/
                                 AGENTS.md, CLAUDE.md, README
```

## 4. Firmware

Dependency direction: external interfaces → command routing/orchestration → product domain → shared services → hardware abstraction. Domain modules must not call GPIO, BLE or flash directly. One driver per peripheral; one motor output authority. Keep board pin maps, calibration and limits centralized. Reuse existing tested drivers and Blocks VM; choose the best implementation after baseline tests rather than rewriting for names alone.

| Module | Responsibility |
|---|---|
| Application | RobotController, ActivityManager, command/input routing, typed events |
| Domain | Adventures, progression, profiles, pet, cards, programs, personality, Free Ride |
| Services | Motion, safety, sensor snapshots, feedback, card decoding/debounce, storage, monotonic time |
| HAL | Motor, encoder if available, IMU, distance, line, touch, card reader, OLED, LED, buzzer, battery, storage |
| Blocks | Existing validated VM with adapters to shared services |
| Transport | BLE and ESP-NOW framing, validation, queues, session handling |

Cooperative nonblocking application loop plus justified independent tasks for time-critical or inherently blocking work. Callbacks enqueue bounded inputs; mutable state has one execution owner. No unbounded allocations/queues or blocking waits in control-critical paths. Measure worst-case scheduling and flash/sensor interference; safety may require independent watchdog or hardware disable. Explicit stop/cancel and asynchronous motion primitives (drive, move distance, turn angle). Remote firmware remains simpler: input calibration/dead zone, buttons, battery, pairing, heartbeat and packets; no gameplay policy.

## 5. State and safety

Independent state dimensions: lifecycle (booting, sleeping, ready, maintenance, fault), activity (idle, Free Ride, mission, program, pairing/setup), phase (preparing, running, evaluating, completed, cancelled; pause only if defined), motion owner (none, remote, app, autonomous), app/remote connectivity, active profile, safety, power. Central activity manager authorizes transitions. Card editing may be a phase within a mission. BLE connection or editor navigation never changes activity automatically.

Boot with outputs disabled, restore validated configuration/profile, initialize peripherals and communications, enter sleeping and wake on head touch. Never resume motion after reboot or reconnect. Fault handling from any operational state; latched faults require explicit recovery after cause resolved.

| Activity | Eligible movement |
|---|---|
| Idle/Free Ride | Remote or app; explicit permitted autonomous actions |
| Adventure 1 | Remote driving and authorized mission actions |
| Adventure 2 | Authorized card runtime; manual drive restricted |
| Later adventures | Mission-specific rule or road runtime |
| Saved program | Authorized runtime; other sources stop only |
| Sleeping/fault | None |

While the app is connected, the robot's local menu is unavailable. The parent uses the app to navigate and explicitly select Free Ride or an eligible game or mission. The paired remote supplies movement input to the selected activity when it permits manual driving. While the app is disconnected, the remote can also navigate the local menu. App movement is eligible only while the remote is disconnected. A locally authorized Blocks program continues through app or remote link changes while safe and ends through the Blocks runtime.

Movement eligibility is separate from an active motion lease. The first eligible movement input acquires exclusive manual motion ownership. When the robot detects the remote connecting during app driving, it stops app motion, revokes the app lease and waits for a fresh centered remote stick followed by fresh movement input. Remote disconnect or input expiry stops dependent motion. The next fresh eligible movement input may acquire a new lease even if the control is still held. Queued input from before a handoff cannot restart motion. Stop overrides any owner. Fresh sequenced packets renew bounded local leases. Link changes leave the active activity in place, and locally authorized autonomous execution may continue while safe. Interrupted transfers preserve the prior valid program. Head touch during movement stops or cancels, otherwise it wakes, pets, starts or confirms according to context. Card recognition is not authorization. Profile switch stops, revokes, cancels unfinished activity, commits old child state and loads new child atomically or rejects safely. Attempts capture immutable profile identity.

Safety supervisor and output gate apply to every actuator path including VM and diagnostics; normal stop, session stop, cancellation, restriction and latched fault are distinct. Validate lift, edge, collision, battery and sensor availability; controlled floor-only tests until edge protection verified. Candidate manual update periods: remote 20–50 ms, app 50–100 ms; leases 200/300 ms respectively; supervision target 10 ms. These are NOT validated safety limits; measure latency, braking distance and interference before demonstration.

Pet score separate per child, 0–100; petting and mission activity increase score. Decay only active child's powered-on awake inactivity, not sleep, charging, active play or off. Rate limit rewards/writes; define score constants, sleep timing and recovery window before implementation. Never gate progression on pet score.

## 6. Identity and storage

Stable unique account, robot, profile, card and program identities; not names, slots or MAC addresses. One robot and up to two children initially. Google authentication distinct from robot claim, device session authorization and child selection. Claim via unique device credential and verified physical possession; exact mechanism pending platform tests. Parent-authorized card linking is persisted and reconciled on robot and backend; one child still requires card. Restore last active profile. On connect and after a committed physical card change, the connected child view follows the robot’s active profile. Pending sync and mission records retain their original profile identities. First-ever unlinked boot, unknown cards and recovery flows need explicit implementation rules.

MongoDB logical entities: parents, robots, profiles, progress, petState, programs (embedding allowed). Server enforces ownership. Firmware NVS candidate for pairing/config/calibration/active profile; LittleFS for profile data, programs and journal subject to capacity tests. Versioned recoverable writes; never format corrupt existing storage automatically. Commit mission result before success notification; preserve prior valid programs on failed replacement. Rate-limit pet persistence with defined bounded loss/recovery policy; verify CORE persistence expectations. Keep authoritative snapshots and bounded persistent journal, revisions, unique records and reset generation. App coordinates idempotent sync and pending cloud uploads. Explicit authorized deletion/transfer/reset/restore; stale generations cannot resurrect data. See PROTOCOLS.

## 7. Missions and programs

Shared mission lifecycle: available → preparing → running → evaluating → completed or retry; cancellation from active phases. Unique attempts with fixed profile and stable mission ID. Compiled versioned definitions and handlers per mission; no custom mission scripting. Mission engine owns lifecycle and evaluation, progression service owns best stars, unlocks and rewards. One star completes, max three, replay keeps highest, checkride unlocks next adventure; no penalty for retries. Free Ride always available after setup. Hints and physical feedback follow CORE and Game Guide. Adventure 1 robot-led with physical confirmation (replay selection pending); later challenge cards, head touch where required and app only for designated experiences.

| Mission | Evaluation input |
|---|---|
| 1.1 | Remote directions and stop |
| 1.2 | Five signal/input rounds |
| 1.3 | Distance, stopped state and bump detection |
| 1.4 | Distance and deceleration |
| 2.1 | At least three instructions executed |
| 2.2 | Reordered execution and Oops |
| 2.3 | Estimated grid endpoint |
| 2.4 | Secret execution and child confirmation |
| 2.5 | Estimated endpoint and turn/route |
| 2.6 | Estimated target and rock-square avoidance; optional child app bonus |

Use calibration-driven reusable measurement; estimated grid position is not independently verified location. Exact star criteria, grid size and sensor tolerances remain pending. Implement ten missions after offline vertical slice.

Physical cards (Forward, Left, Right, Spin, Beep, Happy; Go/Oops/Clear, five-card limit) and later IF/THEN/Blockly share instruction semantics and existing VM where practical. Preserve editable source, executable bytecode and versioned metadata. Program Manager authorizes, validates, stores and explicitly runs/cancels; VM uses shared services and cannot bypass safety. Profile isolation, atomic saves, offline execution. Limited 2.6 editor required for demo but optional to child; miniature IF/THEN later; full editor only after Licence. Firmware enforces unlocks even if UI is bypassed. Preserve opcode IDs and golden tests; firmware owns canonical spec and compiler artifacts, UI pins compatible version.

## 8. Application

Presentation → feature/domain → services → device adapters/server APIs. Feature folders for onboarding, profiles, home, adventures, programs, journal, Free Ride and parental controls. Routes and components do not serialize BLE packets or access database directly. Reuse existing visuals and design tokens; HTML prototype is UX reference subject to CORE overrides. Four child tabs, Home Free Ride panel, honest connection and stale telemetry, all in-scope parent controls. Google/Clerk auth, server authorization, MongoDB. React local state; Zustand and TanStack Query only where justified after dependency checks; IndexedDB for cache/pending uploads, LocalStorage for preferences only. Shared DeviceClient for BLE and simulation: connect/disconnect/query/command/subscribe/sync. Isolate simulated records and credentials from real records. Production/demo builds exclude developer bypasses; server checks also enforce environment isolation.

## 9. Testing and workflow

Three environments: simulation, hardware development, production/demo. Same product contracts; mocks explicitly labeled. Never bypass motor safety. Test levels: host firmware unit (PlatformIO/Unity where suitable), app unit (Vitest where suitable), shared contract fixtures, simulator integration, Playwright flows, real Android and hardware tests, regression and CI. Verify tool compatibility before adding dependencies. CI builds/lints/tests and detects contract drift. Pin dependencies; clang-format, ESLint/Prettier, strict TS where applicable, structured errors/logs and no secrets. Stable main; short-lived feature/fix/refactor branches; reviewed PRs; independent releases and coordinated contract changes.

Current code-ownership overlay (2026-12-18): F owns robot hardware, safety, core firmware, and firmware-side game mission rules/evaluation. A separate Blocks maintainer (B) owns `elxie-firmware/blocks/` and the integrated Blocks runtime, editor, compiler, and VM implementation under `firmware/robot/src/blocks/`. Keep work in those paths minimal; coordinate necessary integration changes with B and prefer firmware-side adapters/interfaces. U owns the application/backend/device client. G supports fixtures, integration, and physical mission verification. This operational assignment supplements the approved ADRs and does not change product architecture or protocol contracts.

Agents load relevant approved docs, inspect code, scope plan, implement, test and report evidence; no unauthorized contract/architecture changes, unrelated refactors, upgrades or merges. AGENTS.md is canonical for workflow boundaries; CLAUDE.md references it. Pin common docs in both repos without independent edits. Done means acceptance criteria, relevant tests, review, documentation and hardware evidence where required.

Delivery gate: reproducible baseline → safety and shared hardware services → agreed contract skeleton → Google login/claim/card → physical 1.1 offline → reboot → reconnect → exactly one correct result; repeat with two children and interrupted sync. Then expand Adventure 1/2, pet and UI; run complete demo rehearsal with matched versions and no bypasses.

## 10. Approved decision register

All 80 decisions explicitly approved in nine rounds on 2026-12-16. The following is a compact register; sections above elaborate their meaning.

| ADR | Decision | Approved direction |
|---|---|---|
| 001 | Repository strategy | Two independent repositories |
| 002 | Architecture style | Modular monoliths |
| 003 | Technology retention | Existing stack and VM, verify builds |
| 004 | Robot-first state ownership | Robot gameplay; backend account/ownership |
| 005 | Contract ownership | Firmware canonical, UI pinned |
| 006 | Communication strategy | BLE JSON, ESP-NOW binary, Blocks binary |
| 007 | Environment separation | Simulation, hardware development, production |
| 008 | Layered firmware architecture | Interfaces, orchestration, domain, services, HAL |
| 009 | Unified hardware services | One authority per hardware resource |
| 010 | Firmware execution model | Nonblocking loop, bounded queues, justified tasks |
| 011 | Internal communication | Typed commands, queries, events; reliable commits |
| 012 | Modular mission implementation | Common lifecycle, handlers and configuration |
| 013 | Blocks VM integration | Retain VM, adapt shared services |
| 014 | Remote responsibilities | Inputs, pairing, transport; robot authorizes motion |
| 015 | Refactoring strategy | Incremental, retire after validation |
| 016 | Firmware engineering standards | Central config, bounded resources, errors, tests |
| 017 | Independent state dimensions | Separate lifecycle, activity, owner, links, profile, safety, power |
| 018 | Central activity manager | Explicit transitions; connection/editor passive |
| 019 | Activity-aware control arbitration | Exclusive manual owner, remote priority with stop and center when taking over app driving |
| 020 | Motion leases | Local expiry; reject stale commands |
| 021 | Connection loss policy | Stop dependent motion; safe local activity continues |
| 022 | Central safety supervision | Universal output gate and stop categories |
| 023 | Context-aware physical inputs | Central touch/card routing and authorization |
| 024 | Safe profile switching | Stop, cancel, commit, load new child |
| 025 | Idle and sleep policy | Active child awake idle decay only |
| 026 | Safe startup and recovery | Restore state, never resume movement |
| 027 | Transport-independent protocol layer | Separate transport, serialization and domain |
| 028 | BLE service strategy | Retain GATT foundation; logical product/Blocks separation |
| 029 | Standard message envelope | Versioned JSON types and errors |
| 030 | Framing and flow control | Bounded NDJSON, serialized writes, priorities |
| 031 | Message reliability | Retry-safe persistence, recoverable events, fresh motion |
| 032 | Manual motion protocol | Sessions, normalized axes, sequence and expiry |
| 033 | Remote binary protocol | Shared versioned ESP-NOW packets |
| 034 | Telemetry architecture | Subscriptions, units, validity, rates |
| 035 | Synchronization strategy | Snapshots plus bounded persistent journal |
| 036 | Program transfer lifecycle | Validate, atomic commit, explicit run |
| 037 | Device authorization | Separate account, ownership, session, child |
| 038 | Protocol versioning | Negotiate version and capabilities |
| 039 | Canonical contract artifacts | Machine-readable, pinned, shared tests |
| 040 | Stable entity identities | Unique robot/profile/card/program IDs |
| 041 | Device claiming | Physical verification and unique credentials |
| 042 | Profile linking | Parent-authorized durable robot/backend association |
| 043 | Database architecture | MongoDB logical entities |
| 044 | Firmware persistence | NVS/LittleFS where suitable, recoverable schemas |
| 045 | Synchronization ownership | Robot authority, app coordinator, cloud backup |
| 046 | Conflict resolution | Revisions, idempotence, reset generations |
| 047 | Data lifecycle | Explicit authorized deletion, transfer, recovery |
| 048 | Common mission lifecycle | Reusable engine and handlers |
| 049 | Versioned mission definitions | Stable IDs and shared curriculum metadata |
| 050 | Physical mission initiation | Robot-led first adventure, cards later |
| 051 | Robot-authoritative evaluation | Observations and permitted confirmation |
| 052 | Progression engine | Central stars, unlocks and rewards |
| 053 | Persistent mission attempts | Unique IDs, fixed child, durable results |
| 054 | Calibration-driven evaluation | Reusable measurement and thresholds |
| 055 | Future adventure extensibility | Extend handlers without core redesign |
| 056 | Feature-based application architecture | Presentation, features, domain, services, server |
| 057 | State management | Scoped React, Zustand/Query where justified |
| 058 | Device abstraction | Real BLE and simulation adapters |
| 059 | Offline application cache | IndexedDB and pending uploads |
| 060 | Design system | Reuse assets, centralized tokens |
| 061 | Backend modularity | Next.js, Clerk, MongoDB, server authorization |
| 062 | Environment isolation | No production development bypasses |
| 063 | Incremental application refactoring | Preserve working implementations |
| 064 | Unified program execution | Shared semantics and VM where practical |
| 065 | Program representation | Source, bytecode, metadata |
| 066 | Central Program Manager | Validation, permissions, storage, execution |
| 067 | Progressive programming access | Robot and UI enforce curriculum |
| 068 | Blocks artifact ownership | Firmware canonical language artifacts |
| 069 | Program isolation | Per-child saved programs, offline execution |
| 070 | VM safety integration | Shared hardware and safety controls |
| 071 | Incremental Blocks development | Prioritize Adventure 2, preserve future editor |
| 072 | Multi-level testing | Unit, contract, simulation, integration, hardware |
| 073 | Engineering standards | Formatting, typing, dependencies, errors, logging |
| 074 | Continuous integration | Build, lint, test and compatibility |
| 075 | Developer ownership | Firmware, app, gameplay/integration |
| 076 | Scoped AI-agent workflow | Relevant context, bounded scope, tests, review |
| 077 | Canonical documentation | Shared docs and repo agent guidance |
| 078 | Git workflow | Stable main, short branches, PRs, independent releases |
| 079 | Definition of done | Acceptance, tests, compliance, review |
| 080 | Vertical-slice delivery | One offline mission end-to-end first |

## 11. Open engineering decisions and validation gates

Exact security/claim mechanism, GATT UUIDs, wire schemas, buffer and packet sizes, remote button mapping, safe timing and braking, hardware availability and edge/lift detection, grid calibration, Adventure 1 replay, second-star criteria, pet parameters and durability, storage capacities/migrations, program limits and VM mapping, app dependency versions, UI Git provenance, factory tooling on Ubuntu, actual developer assignments and demo date. No hardware tests, builds or source modifications performed in this consolidation. Resolve each before the affected implementation; do not silently treat candidate values as approved. Next: repository preparation and IMPLEMENTATION_PLAN.md.
