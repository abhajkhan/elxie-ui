# ELXIE — Implementation Plan

Version 0.2 | 2026-12-18 | Ownership and scope clarification for Milestone 1

## 1. Objective and constraints

Deliver a genuine investor demonstration of core ELXIE functionality and Adventures 1–2 (10 missions, 30 possible stars). Preserve reusable firmware and existing Blocks VM, UI assets and tooling. Physical play after one-time setup must work offline; robot owns gameplay, safety, progress and pet state. Two independent child profiles, mandatory physical card association even for one child, one robot initially. App: Android PWA, Google/Clerk, Home, Adventure, Programs, Journal, Home Free Ride panel and in-scope parent controls. Mission 2.6 app bonus is implemented but optional for the child. No production/demo bypass. Later adventures, full Blockly after Licence, weekly challenges, native app and multiple robots are outside this milestone; retain extension points.

Authority: approved ELXIE_CORE.md, ARCHITECTURE.md (ADR-001–080), PROTOCOLS.md, SYSTEM_AUDIT.md, BASELINE_VERIFICATION.md. This plan sequences approved work; it does not supersede requirements or freeze draft protocol details. Agents must read relevant local source documents before implementing. Exact module paths are determined by inspection rather than assumed. The current plan is based on the approved discussions and uploaded baseline report, not a new source audit.

## 2. Workspace and baseline

Workspace: `/home/abhajkhan/Code/elxtronLabWorkspace/elxie/` with independent `elxie-firmware/`, `elxie-ui/`, and common `docs/`.

Reported initial commits (not post-remediation commits):

- Firmware main: d6691f912ea0d3b9cb0d0daf57917f49ed2ff22e; remote `elxtron` (ElxtronLabs/Elxie_Firmware). No upstream reported.
- UI UI_prototype: 434e7ba3c3ef34bf0d8b7cb6f512c9a4531de4fe; remote `origin` (abhajkhan/elxie-ui). Do not assume main contains the latest UI.
- Historical monorepo: ElxtronLabs/elxie, d42773dddd27087c18dad6e7c3cf5e860c24645a.

December 17 remediation: robot/remote builds pass; UI lint (zero warnings/errors), typecheck, 37 tests and build pass; Blocks npm test and clean test dependency install pass, 19 host compilation units pass; card sanitizer tests, generator/sync checks, simulated joystick release and Git exclusion probes pass. Remediation is uncommitted. No hardware, authenticated integration, deployment, remote reachability or clean UI install verified. Native ESP-IDF/WASM builds not exercised. Initial firmware builds used caches. Do not reopen resolved failures without regression evidence.

## 3. Ownership and scheduling

| Role | Primary ownership | Coordination |
| --- | --- | --- |
| F — firmware and mission developer | Robot HAL, motion/safety, orchestration, transport, persistence, firmware-side game mission rules and evaluation | Owns firmware contracts; coordinates any required Blocks integration with B |
| B — Blocks maintainer (separate developer) | `elxie-firmware/blocks/` and integrated Blocks runtime/editor/compiler/VM implementation | Reviews and owns Blocks-internal changes; agrees interfaces with F and U |
| U — application developer | UI, Clerk/backend, device client, cache, deployment | Pins contracts; owns app integration and UX |
| G — test/integration developer | Host fixtures, system integration, physical mission verification | Coordinates firmware evidence with F and Blocks coverage with B |

The user's implementation focus is F: robot firmware behavior and game mission logic. Blocks is maintained by B; minimize changes in the Blocks subtree and integrated Blocks runtime. Prefer firmware-side adapters and mission/service interfaces. Any necessary Blocks-internal behavior or VM/compiler/editor change must be scoped and coordinated with B before editing. Existing task IDs remain technical scope; where a task crosses this ownership boundary, B is a required collaborator even if not listed as the primary owner. Use short-lived branches/worktrees; avoid concurrent edits to shared modules or generated artifacts. Cross-repo changes use linked PRs and explicit compatible contract revisions. Run UI simulation in parallel with hardware foundation. No calendar estimate until hardware availability and team capacity are known.

## 4. Execution backlog

Status at plan creation: P0 executable checks reported passing; final baseline checkpoint and all subsequent tasks pending. Dependency IDs are minimum prerequisites; related interface definitions may be developed collaboratively before implementation. Each row is a task or small PR group; split further if necessary.

| ID   | Owner | Task                                                                                                                                                                                       | Depends on                         | Acceptance / evidence                                                                                                                                               |
| ---- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0.1 | F+U   | Review remediation diff, resolve untracked robot ignore file, commit separately, record actual SHAs and upstreams; verify authorized remote access and choose stable UI development branch | —                                  | Clean reviewed snapshots; no secrets or generated caches; actual SHAs recorded; no destructive history changes                                                      |
| P0.2 | F+U   | Reproducible builds, CI, pinned tools and agent instructions; verify UI npm ci in disposable checkout and firmware clean builds                                                            | P0.1                               | Existing checks pass; documented commands; CI smoke checks; no unnecessary dependency upgrades                                                                      |
| P0.3 | G     | Inventory physical robot/remote, board revision, available sensors/cards, testbench and baseline behaviour                                                                                 | P0.1                               | Recorded observations, hardware availability, safe test procedure; missing capabilities flagged                                                                     |
| P1.1 | F     | Inventory duplicate HALs and choose canonical motor/sensor/feedback drivers; centralized board config                                                                                      | P0.2, P0.3                         | One selected authority per peripheral, compatibility tests, migration plan for legacy callers                                                                       |
| P1.2 | F+B   | Shared nonblocking motion service, safety supervisor and output gate; route legacy and VM actuation                                                                                        | P1.1                               | Outputs safe on boot/fault, no bypass path; unit and controlled hardware stop tests                                                                                 |
| P1.3 | F+B   | Activity manager, exclusive arbitration, lease expiry, remote takeover, stale input rejection, independent safety scheduling                                                               | P1.2                               | Lost-release, contention, stale session, reconnect and fault tests; measured stop times under load                                                                  |
| P1.4 | G     | Host fixtures for mission lifecycle, card sequence, progression and safety interruption                                                                                                    | P0.2                               | Deterministic tests independent of GPIO/BLE; no parallel rewrite of F modules                                                                                       |
| P2.1 | F     | Canonical product/remote contract skeleton, version/authorization semantics, fixtures, exact initial schemas                                                                               | P0.2                               | Reviewed by U/G; firmware-owned versioned bundle; wire limits and compatibility explicit                                                                            |
| P2.2 | F     | BLE framing/queues/handshake/router, ESP-NOW packet validation, telemetry and motion session integration                                                                                   | P1.3, P2.1                         | Fragmentation, overflow, duplicate/stale inputs, version mismatch, coexistence and stop tests                                                                       |
| P2.3 | U     | Shared DeviceClient, BLE/simulation adapters, contract pinning and state handling                                                                                                          | P2.1                               | Shared fixtures pass; simulator isolated; connection/editor does not capture mode                                                                                   |
| P2.4 | U     | Home Free Ride panel, joystick, honk, RGB, robot/remote battery and sensor freshness UI                                                                                                    | P2.3                               | Simulation tests for release, disconnect and unavailable readings; hardware drive gated on P1/P2 safety validation                                                  |
| P3.1 | F+U   | Finalize secure claim/authorization and offline session design; validate Android BLE support, device credential provisioning, physical verification and recovery                           | P2.1, P0.3                         | Reviewed threat model and concrete tested mechanism; unauthorized clients cannot control or read child records                                                      |
| P3.2 | F     | Versioned recoverable storage, profile/card association, active child restore, per-child progress/pet/program state and journal primitives                                                 | P1.1, P2.1, P3.1                   | Two-child isolation; interrupted write recovery; no auto-format; persistent revision/generation                                                                     |
| P3.3 | U     | Clerk Google sign-in, backend ownership and profile APIs, one-robot/two-child onboarding and card link reconciliation                                                                      | P2.3, P3.1                         | Server authorization, interrupted setup retry, mandatory card for each child, no secret exposure                                                                    |
| P3.4 | F     | Claim/session enforcement and physical profile switching integrated with activity manager                                                                                                  | P2.2, P3.1, P3.2                   | Authorized session, physical card required, stop/cancel/commit/load; correct child after reboot                                                                     |
| P3.5 | U     | IndexedDB cache/pending uploads, sync coordinator and backend idempotent reconciliation                                                                                                    | P2.3, P3.2, P3.3                   | Offline queue, retry/revision/generation tests, snapshot fallback, no app-granted stars                                                                             |
| P4.1 | F+G   | Common mission/progression engine and 1.1 Zoom Zoom; feedback and unique attempt attribution                                                                                               | P1.3, P1.4, P3.2                   | Directions and stop evaluated by robot; spin bonus per guide; durable success, replay retains best stars                                                            |
| P4.2 | U     | Adventure and Home state/progress views for 1.1; correct active versus selected child, connection and sync states                                                                          | P2.3, P3.3, P3.5                   | App reflects real and simulated authoritative results without granting progress                                                                                     |
| P4.3 | F+U+G | Offline vertical slice on actual Android, robot and remote                                                                                                                                 | P2.2, P3.4, P4.1, P4.2             | Google setup/claim/link; phone disconnected and internet off; 1.1 completed; power cycle; reconnect; exactly one correct result on app/backend; repeat second child |
| P5.1 | F+G   | Adventure 1 missions 1.2 Go & Stop, 1.3 Park in the Garage, 1.4 Special Delivery; checkride and Feed Me                                                                                    | P4.3                               | Five signal rounds, garage and delivery criteria tested physically; unlock Adventure 2; all open missions replayable                                                |
| P5.2 | F+G   | Pet/personality/idle/sleep, rate-limited persistence and feedback services                                                                                                                 | P3.2, P4.3                         | Per-child pet 0–100; awake active-child idle decay only; no decay when off/sleep/charging/playing; reboot retention per agreed durability                           |
| P6.1 | B+F   | Card identification/routing, five-instruction editing, Go/Oops/Clear, saved source and program manager/VM adapter                                                                          | P4.3, P1.2                         | Validated card actions; bounded execution, cancellation, profile isolation and atomic saves; canonical VM tests pass                                                |
| P6.2 | F+B   | Grid motion calibration, reusable turn and position estimates, sensor validity and card runtime safety                                                                                     | P6.1                               | Measured forward/quarter turn error on chosen mat; safe abort; no claim of verified physical position from estimates alone                                          |
| P6.3 | F+B   | Adventure 2 missions 2.1–2.6, checkride and rewards; F owns mission rules, B owns Blocks-side implementation                                                                               | P5.1, P6.2                         | Real card runs, per-mission criteria, retry and stars verified; 2.6 target reached without entering estimated rock square; no unauthorized full editor              |
| P6.4 | U+B   | Limited 2.6 card-to-block bonus, binary transfer and explicit authorized run                                                                                                               | P6.1, P2.3, P3.4                   | Source order preserved; edit/send/run; invalid/partial upload retains previous program; constrained instructions, no Licence bypass                                 |
| P7.1 | U     | Complete Home, Adventure, Programs, Journal and approved parent controls; retain existing visual assets                                                                                    | P4.3; integrate P5/P6 as available | No dedicated Free Play tab; correct locks, profiles, scores, saved programs, stale/offline states and parent authorization                                          |
| P7.2 | U+F   | Real Free Ride integration and remaining sync/telemetry/recovery checks                                                                                                                    | P2.4, P4.3                         | Real joystick stop on lease expiry, remote/app arbitration, both batteries, sensor validity; idempotent cloud updates                                               |
| P8.1 | B+G+F+U | Full regression, physical mission testing, profile isolation, failure injection and Android E2E                                                                                           | P5.2, P6.3, P6.4, P7.1, P7.2       | All ten missions playable; agreed star criteria; no data loss/duplicate result; measured safety; defects triaged                                                    |
| P8.2 | B+F+U+G | Release candidate, deployment and investor rehearsal                                                                                                                                       | P8.1                               | Matched release SHAs/contracts; production/demo environment no bypass; documented setup/reset/recovery; actual rehearsal passed                                     |

## 5. Parallel work and gates

- Foundation: F works P1.1–P1.3 with B on any integrated Blocks runtime path; U builds simulator/client after shared P2.1; G creates host fixtures and hardware inventory. F and U agree contracts and security early. Do not integrate real motor drive until P1 safety gate passes.
- Identity: F owns P3.2/P3.4, U owns P3.3/P3.5; agree storage and sync interfaces first. G develops 1.1 using fixtures, integrates once motion and profile APIs are stable.
- Expansion: after P4.3, F owns firmware-side mission rules and evaluation; B owns Blocks-internal card/VM implementation, with G supporting fixtures and physical validation; F handles hardware calibration and pet/feedback; U completes screens and limited editor with B for editor integration. Do not expand curriculum ahead of proven vertical slice except isolated test/design preparation.
- Release: integrate matched commits, test hardware under supervised controlled floor conditions, rehearse complete demo. No unverified capability should be advertised as working.

## 6. Milestone gates

| Gate              | Required proof                                                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| G0 baseline       | Reviewed clean commits, reproducible builds/tests, agent docs, recorded toolchain and remaining gaps                                         |
| G1 safety         | Single output authority, no bypass; measured bounded stop and stale-input rejection under radio/flash/sensor load; supervised physical tests |
| G2 vertical slice | P4.3 passes with two children, no internet during play, reboot and exactly-once synchronized result; unauthorized control rejected           |
| G3 curriculum     | 10 missions, max 30 stars under agreed criteria, checkrides, Feed Me, offline card runs and optional app bonus; per-child persistence        |
| G4 demo           | Real hardware + Android PWA + authorized backend, complete UX, matched releases, documented recovery, no bypasses; sign-off by owners        |

For failures, record evidence and reopen the relevant task. A simulator pass cannot close a hardware gate. Timings in PROTOCOLS are targets until measured; test with safe mechanical setup and controlled floor before child use. This is not a product safety certification.

## 7. Existing test commands

Run from the respective roots, with the installed PlatformIO executable on PATH (reported location `~/.platformio/penv/bin/pio`). Verify exact arguments in current source.

Firmware root:

```sh
pio run -d firmware/robot
pio run -d firmware/remote
bash firmware/robot/test_host/cards/run.sh
(cd blocks && npm test)
python3 blocks/tools/gen_opcodes.py --check
node tools/sync-blocks-editor.mjs --check
```

Blocks test dependencies: `npm ci --ignore-scripts --no-audit --no-fund` in blocks/. Use `--ui-dir` for non-sibling UI checkouts per remediated script. UI root: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Verify clean lockfile install separately. Retain existing tests and scripts; add test tools only where justified. Report exit codes, test counts, failures and skipped checks. CI must detect drift without modifying tracked files.

## 8. Decisions to resolve just in time

| Before | Pending decision/validation                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------- |
| P1     | Actual sensors, edge/lift protection, motor and battery limits, stop deadline/braking, remote takeover mapping                  |
| P2     | Exact UUIDs, framing limits, ESP-NOW packet widths, freshness/session semantics, version/schema fixtures                        |
| P3     | Device provisioning/claim, offline authorization/revocation, storage capacity and crash recovery, deletion/reset reconciliation |
| P4/P5  | Adventure 1 start/replay controls, second-star criteria, bonus evaluation, physical timing thresholds, feedback                 |
| P5.2   | Pet increments/decay, sleep timing, flash wear and durability window                                                            |
| P6     | Grid size (20/25 cm), tolerances, card classification, VM mapping and limits, 2.6 restricted editor rules                       |
| P7/P8  | Exact parental control scope per approved CORE, Android browser tests, database/deployment credentials, release/reset procedure |

Do not invent missing product rules or silently upgrade technology. Escalate unresolved decisions to product owner before implementing affected behaviour. Use explicit test-only fakes for unrelated parallel work.

## 9. Task workflow / definition of done

Read relevant requirements and approved ADRs; inspect implementation and existing tests; propose narrow scope and affected contracts; work on task branch; add tests and implement; verify changed areas and baseline; review diff and report evidence/limitations; open PR with dependency IDs and compatible contract version. No unsolicited refactoring, dependency upgrades, hardware flashing, deployment, pushes or merges. Hardware-dependent tests require supervised authorized execution. Update plan status and evidence when accepted; never mark a task complete solely on agent assertion.

Next deliverable: workspace and repository-specific AGENTS.md/CLAUDE.md (preserve useful existing UI and Blocks guidance; consolidate common rules). First implementation task after baseline checkpoint: P1.1 in firmware, with P2.1 contract collaboration, U simulator planning and G fixtures/hardware inventory in parallel.
