# ELXIE — Consolidated System Audit

Version 0.1 | 2026-12-16 | Review baseline, not implementation authorization

## 1. Executive conclusion

Retain the existing technical stack and hardware-tested code; refactor duplicated hardware services and control policy; introduce the physical-first product domain. A wholesale rewrite is not justified by the supplied audits. Milestone 1 remains core foundation plus Adventures 1–2 (10 missions, 30 stars). Safety precedes motor demonstrations. Establish a single offline mission vertical slice before expanding content.

## 2. Evidence and provenance

Sources: approved ELXIE_CORE v0.1; FIRMWARE_AUDIT §§1–14 (FW); APP_AUDIT §§1–15 (APP); INTEGRATION_AUDIT §§1–13 (INT). The user approved CORE despite its stale draft header; pending engineering decisions remain open. Firmware baseline d42773dddd27087c18dad6e7c3cf5e860c24645a, local main; 13 factory-tool line-ending changes reported. UI snapshot lacks Git metadata: canonical revision must be established before migration. No remote fetch, builds, tests, hardware validation or independent source inspection performed for this consolidation. Earlier reports are static source reviews; their claims are not measured results. Use prefixed original finding IDs to avoid collisions.

## 3. Current architecture

Android Next.js/React PWA → Clerk and Next route handlers → MongoDB account-level progress. PWA → Web Bluetooth shared GATT connection → NUS newline JSON and binary Blocks service → ESP32-S3 HOME firmware (Arduino/PlatformIO). ESP8266 remote → ESP-NOW. Robot cooperative loop plus callbacks and face task; legacy games and Blocks each own duplicated hardware services. Existing live games and controls are not the approved adventure curriculum. See INT §§2–3 and FW §§3–6.

## 4. Consolidated findings

| ID | Priority | Finding | Evidence from reports | Closure evidence |
|---|---|---|---|---|
| SYS-01 | P0 | No guaranteed app motor stop deadline; legacy stop shape ignored | FW F-01; INT-01, §3.2, C-2 | Robot-enforced command lease, repeated held input, measured stop under lost release, backgrounding and link loss |
| SYS-02 | P0 | Unsynchronized single-slot BLE RX, blocking TX and sonar | FW F-02/F-04; INT §3.1 | Bounded queues, overflow policy, measured loop and stop latency |
| SYS-03 | P0 | BLE connection captures control; editor attach enters Blocks; remote connectivity flaps trigger transitions | FW F-05/F-06; INT-02–05 | Passive observation does not interrupt play; explicit ownership; tested mode and disconnect policy |
| SYS-04 | P0 | Missing profiles, card link, durable progress and sync | FW F-03/F-14; INT-08–10 | Two isolated children, offline result survives reboot and repeated sync |
| SYS-05 | P0 | Divergent contracts, unenforced handshake, missing errors and capability negotiation | FW F-15/F-20; INT-12/15, §3.1 | Canonical versioned schemas, shared positive/negative fixtures, compatible release declaration |
| SYS-06 | P0 | Unrestricted editor, VM and development commands reachable | APP F-05; INT-16 | Robot-side authorization and unlock enforcement, demo build has no bypass |
| SYS-07 | P0 | Duplicate HAL, inconsistent safety coverage; no edge detection | FW F-08/F-09/F-17 | Single actuator authority; universal stop; verify physical safety and restrict demo surface until edge risk addressed |
| SYS-08 | P0 | Robot claim and BLE security absent | FW F-07; INT §3.1, D-07 | Unauthorized control and child-data access rejected; ownership verified |
| SYS-09 | P1 | Mission engine and approved curriculum absent; stars computed in multiple places | FW §8; INT-06 | Robot evaluates all ten missions, best stars capped at three each, checkrides unlock correctly |
| SYS-10 | P1 | Browser-owned pet score shared across profiles | INT-07; APP §7–8 | Robot-owned bounded per-child score, powered-on inactivity only, persistence verified |
| SYS-11 | P1 | Timed card motion, missing card vocabulary, unused encoders | FW F-12/F-13 | Verify card capacity and hardware; calibrated grid motion and real completion detection |
| SYS-12 | P1 | Storage format-on-failure risks loss; battery and watchdog gaps | FW F-10/F-11/F-19; INT C-8 | Distinguish blank first boot from corruption; recovery, low-voltage and reset tests |
| SYS-13 | P1 | Misleading telemetry and unverified MTU | INT-11/13 | Units, validity, freshness and negotiated fragmentation tested |
| SYS-14 | P1 | Duplicated VM/spec/editor artifacts, old sync target, no cross-repo tests | FW F-21/F-22; INT-14/15, §§8–9 | Pinned artifacts, drift checks, CI and simulated device |
| SYS-15 | P1 | Parent/child UX, authorization and account-scoped data model insufficient | APP §§4–5, 10–14 | Google login, robot claim, child chooser, adult controls, four child destinations and isolated queries |
| SYS-16 | P2 | Optional 2.6 editor round trip absent; legacy content and autorun drift | INT §§7, 10–11 | Constrained edit/run only if scheduled; retire obsolete product paths |

P0 = foundational/demo blocker; P1 = required milestone work; P2 = optional/later. Priorities are consolidation recommendations, not measured severity. Safety-related work within P1 must also precede affected hardware demos.

## 5. Component disposition

| Retain | Refactor / extend | Replace / retire from product | Introduce |
|---|---|---|---|
| Arduino/PlatformIO, ESP-NOW baseline, remote, VM and bytecode tests, card reader, factory tools | Blocks motion/sensor/face services as candidate common HAL; merge gyro/trim; card sequencer; storage; battery; BLE transport | Duplicate drivers, connection-based arbitration, legacy game curriculum | Safety supervisor, explicit modes, mission engine, profile store, result sync, pet score |
| Next/React/TypeScript/Tailwind shell, mascot, controls, Clerk/MongoDB boundaries, Blockly compiler | UI routes, device client, cache/API, telemetry, parent settings | Browser trust, account-level curriculum scoring, unrestricted editor, old app deployment path after verification | Child/robot entities, Adventure/Journal, simulation adapter, contract tests |

Retain existing frameworks provisionally; verify Google OAuth, deployment, builds and dependencies. Do not delete legacy code until regression/reference and deployment dependencies are checked. Blocks motion is a candidate, not a selected implementation. Preserve UI-specific editor bridge changes rather than overwriting the entire Studio tree.

## 6. Requirements coverage

Core foundation: partial live control, sign-in scaffolding, pairing, telemetry and petting; missing child/card ownership, durable results, synchronization and per-child pet score. Adventure 1: no approved mission implementation; reusable motion, timing and feedback. Adventure 2: reusable reader/compiler/VM, missing mission-specific cards, Go/Oops/Clear, grid semantics and progression. UI: existing shell and Free Ride; missing approved navigation, Journal, parent controls and child chooser. Full editor must remain locked until Licence. Weekly challenges, later adventures, native/iOS and multi-robot management remain deferred. Mission 2.6 app bonus is optional; explicitly reconcile CORE exit-criteria wording if deferred. See CORE §§2–7,12; FW §8; APP §10.

## 7. Architecture decisions for review

Use INT D-01–D-12 as the decision register. Resolve D-01 control arbitration and safety first; D-02 protocol and D-07 identity/security next; D-05 profile/card lifecycle; D-03 result authority and D-06 sync; D-04 mission start; D-08 program ownership and D-10 environment gates. D-09 Blocks distribution, D-11 pet rules and D-12 legacy retirement may proceed in parallel. Candidate direction: firmware authoritative for physical results and pet state; backend authoritative for account ownership; app observes and caches. Prefer cleaned-up JSON product protocol plus retained binary VM protocol, subject to design review. No wire schema or timeout value is approved here.

## 8. Repository and agent boundaries

Two repositories are feasible because audits found no cross-tree build-time imports. Runtime coupling remains. Proposed firmware repository owns robot, remote, factory tools, canonical contracts and shared Blocks artifacts; UI pins released contract/artifact versions. Establish fixtures and compatibility declarations before migration, verify UI Git provenance, preserve history, retire old app only after deployment checks. No third repository required initially. Agents work in separate repository-scoped sessions; shared interface changes require coordinated review. Instructions are not a substitute for filesystem permissions and protected branches.

## 9. Delivery and validation gates

1. Agree architecture, safety and contract skeleton; record source/device versions and kit availability.
2. Verify safety on controlled hardware: stop deadline, queue pressure, remote/app arbitration, editor attach/exit, lift/tilt, battery and link loss. Do not demonstrate unsafe motor control.
3. Vertical slice: Google login, verified robot association, one child/card, physical mission 1.1 offline, reboot, reconnect, exactly one attributed result. Repeat with second child and interrupted sync.
4. Complete Adventure 1 and Feed Me, then Adventure 2; verify actual physical outcomes and retry/star rules. Complete UI and per-child pet score in parallel against fixtures.
5. Demo release: real Android phone, matched firmware/UI/contract versions, no dev bypasses, honest telemetry, complete rehearsal. Optional 2.6 bonus only after physical 2.6 works.

Existing VM/card/compiler tests and UI unit tests are useful but do not prove cross-repository integration. Add shared fixtures, firmware CI, simulated device adapter and controlled hardware tests. No tests have been executed in this consolidation.

## 10. Corrections and open limitations

INT §10 supersedes overly broad earlier claims: lost stop has incidental stop paths but no designed deadline; remote lockout excludes some Blocks behavior; editor attachment and remote flaps are additional mode risks; preserve intentional blank-partition initialization while preventing destructive recovery; two JSON docs diverge. CORE approval is confirmed by user, not by header. Hardware availability, encoder functionality, card allocation, grid size, mission initiation, second-star checks, pet constants, demo date, auth configuration and UI revision remain unresolved. No source files or repositories were changed. Next deliverable: ARCHITECTURE.md and PROTOCOLS.md after decision review.
