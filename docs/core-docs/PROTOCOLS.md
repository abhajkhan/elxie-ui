# ELXIE — Communication Protocols

Version 0.1 | 2026-12-16 | Approved protocol architecture; draft wire contract

## 1. Scope

Companion to ELXIE_CORE.md and ARCHITECTURE.md. Implements approved ADR-027–039 and related safety, identity, storage and program decisions. This document defines semantics and candidate message shapes, not a frozen wire specification. Do not independently implement guessed UUIDs, packet widths, credentials or schemas: finalize the relevant machine-readable contract and fixtures together first.

## 2. Links and responsibilities

| Link | Transport | Purpose |
|---|---|---|
| PWA ↔ robot | BLE GATT, newline-delimited JSON | Product commands, queries, responses, events, telemetry, sync |
| PWA ↔ robot | Existing binary Blocks service | Program transfer and status |
| Remote ↔ robot | ESP-NOW binary | Pairing, control input, heartbeat, status |
| PWA ↔ backend | HTTPS JSON | Authentication, ownership, synchronized records |

Transport, framing, schema validation, command dispatch and product logic are separate. Keep existing GATT service foundations where practical. Logical product command/response and Blocks transfer/status channels need not each be separate characteristics. Verify UUIDs and actual characteristic properties against source before freezing. Simulation and authorized diagnostic transport obey the same semantics and safety policies.

## 3. Connection and authorization

Discovery → GATT connection and notification setup → version and capability handshake → authorize session → protected state snapshot → background sync for all authorized linked children → automatic vital telemetry. The app follows the active child from the protected snapshot and committed physical card changes. Connection is not control ownership. Incompatible major versions or missing required capabilities prevent affected commands. Authorization distinguishes authenticated parent, device ownership, authorized device session and selected child. Physical cards are selectors, not authentication credentials. Initial claiming needs unique device credentials and physical possession verification; exact cryptographic protocol remains pending. Preauthorization messages expose only minimal discovery/handshake data, not child records. Parent-only operations require authorization beyond UI hiding. Reject unauthorized access to records or actuators, including binary VM service and diagnostics. No globally hardcoded secrets. Define session expiry, revocation, replay protection, credential provisioning, offline authorization and recovery before real integration.

## 4. Product message envelope (candidate)

UTF-8 JSON, one object per newline frame. Fields and types below are proposed; schemas will freeze required/optional fields, lengths, enum values and numeric bounds.

```json
{"v":1,"type":"cmd","id":"r104","name":"mission.start","data":{"missionId":"1.1"}}
{"v":1,"type":"res","id":"r104","ok":true,"data":{"attemptId":"a208","status":"preparing"}}
{"v":1,"type":"event","name":"mission.completed","data":{"attemptId":"a208","profileId":"child-a","missionId":"1.1","stars":1,"revision":42}}
{"v":1,"type":"res","id":"r105","ok":false,"error":{"code":"ADVENTURE_LOCKED","retryable":false}}
```

| Field | Meaning |
|---|---|
| v | Protocol major version |
| type | cmd, query, res, event, stream |
| id | Request correlation identifier (request/response) |
| name | Namespaced operation or event |
| data | Operation-specific payload |
| ok | Response success flag |
| error | Structured error code and retryability on failure |

Command acceptance differs from execution completion. Long operations return an identifier and report terminal outcome asynchronously; query/reconcile after loss. Persistent commands are retry-safe with scoped deduplication; define durable idempotency identities for operations that survive reboot. Never automatically retry motion or run commands after uncertain outcome. Query authoritative state. Unrecognized/malformed operations are safely rejected. Error reply only where correlation and transport permit.

## 5. Framing and reliability

Incrementally parse bounded NDJSON receive buffers across fragmented/coalesced writes. Serialize frame fragments to prevent interleaving; respect negotiated or conservatively verified usable GATT payload rather than assuming MTU. Clear incomplete frames at disconnect; on oversized frame discard safely through next delimiter. Bound queues and allocations, apply backpressure, coalesce stale telemetry, reject overflowed critical requests explicitly where possible. Do not allow slow parsing, notification sending, sensor polling or flash writes to delay safety supervision. Stop processing gets priority plus independent local expiry; no promise that a queued stop is delivered. Binary program transfer has independent bounded lifecycle and must not starve safety. Define frame limits, write modes, pacing and queue capacity after tests on ESP32 and Android.

| Traffic | Delivery policy |
|---|---|
| Link/unlink, save/delete, other durable changes | Confirmed outcome and idempotent retry |
| Mission/program start | Correlated acceptance, no duplicate start, terminal state query |
| Mission result and progression | Persist before event, recover via sync |
| Motion | Fresh authorized sequenced inputs only; no backlog/retry |
| Telemetry | Best effort, latest valid sample |
| Stop | Immediate local handling when received, independent watchdog fallback |

## 6. Candidate operation inventory

Names are provisional. Each operation requires explicit payload schema, permission, lifecycle preconditions, response, error, retry and timeout rules. Do not expose app mission start if physical curriculum disallows it.

| Namespace | Operations | Semantics / permissions |
|---|---|---|
| device | hello, getState, getCapabilities | Minimal preauth handshake; protected full state |
| control | acquire, drive, stop, release | Eligible authorized owner; stop may be requested by authorized non-owner |
| activity | startFreeRide | Explicit mode selection. Grants no motion lease |
| profile | list, link, unlink, getActive | Parent-authorized association; physical card selects active child |
| mission | start, cancel, getState | Activity and unlock restrictions, fixed attempt profile |
| progress | getSummary, getDetails | Robot read-only authority; no award command |
| pet | getState | Robot-owned; no app score setter |
| program | list, save, run, stop, delete | Profile, curriculum, validation and explicit execution |
| sync | getStatus, pull, ack | Authorized records, revision/generation aware |
| telemetry | subscribe, unsubscribe | Authorized bounded groups/rates |
| feedback | honk, setLedColor | Permitted context and safe output limits |
| diagnostics | getStatus, getCounters | Safe diagnostics; development operations separately gated |

Candidate events: device.stateChanged, control.ownerChanged, control.stopped, profile.cardDetected, profile.changed, mission.started, mission.completed, mission.cancelled, progress.changed, pet.changed, program.started, program.completed, program.failed, safety.changed. Events report actual state, not speculative UI success. Durable outcomes recover through snapshot/journal even if notification lost.

Candidate error codes: INVALID_MESSAGE, UNKNOWN_COMMAND, VERSION_MISMATCH, UNAUTHORIZED, INVALID_PROFILE, PROFILE_MISMATCH, INVALID_STATE, BUSY, CONTROL_DENIED, SESSION_EXPIRED, ADVENTURE_LOCKED, SAFETY_RESTRICTED, STORAGE_FAILURE, TRANSFER_FAILED, RESOURCE_LIMIT. UI localizes child/parent explanations. Retryability is operation/context dependent; never use a retryable flag to replay stale motion.

## 7. Manual motion and ESP-NOW

The remote is the default owner of manual motion, and the connected app only syncs and displays (decisions A-1 to A-6, firmware developer, 2026-12-18; detail in `contracts/product/FREE_RIDE.md`). The local menu stays available and the remote navigates and plays as usual while the app is connected; nothing changes except while the app owns control. The app may take control from a connected remote only after the parent explicitly confirms it ("the control of the robot will now be owned by the app and the remote will become inactive"). Taking control stops all current motion, and the robot waits for app input. While the app owns control, remote input is ignored (no stop override) and a remote connecting later does not take control back. Leaving the control page needs a second parent confirmation ("the app is leaving the robot's control and the remote will now take the ownership"); release, app disconnect or session idle timeout stop motion, return the robot to idle and give control to the remote, which must then show a centred stick and fresh movement input before it can drive. Only the client that started Free Ride can stop it explicitly. After remote disconnect or manual input expiry, the robot stops dependent motion. The next fresh eligible input may drive even if the control is still held. Discard pending drive input received before a handoff. A locally authorized Blocks program can continue through either link changing while safe. Connect-time sync (A-6): on every connection after initial setup the robot makes its unsynced mission and progress records available and the app pulls them after the handshake.

In the versioned product protocol, the app explicitly acquires a control session and the first eligible movement input acquires the motion lease. Bind the session to the authorized connection, current activity and profile. Require a new session after cancellation, takeover, disconnect, expiry or reboot. Reject old sessions, duplicate or out-of-order sequences, invalid axes, unauthorized sources and unsafe states. Only fresh eligible input renews the local lease. Neutral input stops and release revokes ownership. The app sends stop on release, touch cancellation, screen exit and backgrounding where possible. Local expiry also protects against a lost stop.

**Free Ride entry.** An explicit Start Free Ride action uses the product command envelope. This operation requires a completed product handshake. The robot accepts it in idle or Free Ride and acknowledges the actual mode. Entry from idle leaves the motors stopped. Requests during an active game, program or pairing return `BUSY`. Repeating the request while already in Free Ride acknowledges the current mode. This operation does not create a motion session. The app refreshes held joystick input while eligible and stops refreshing on release, loss of eligibility or screen exit.

```json
{"v":1,"type":"cmd","id":"fr-1","name":"activity.startFreeRide","data":{}}
{"v":1,"type":"res","id":"fr-1","ok":true,"data":{"activity":"freeRide"}}
{"v":1,"type":"res","id":"fr-2","ok":false,"error":{"code":"BUSY","retryable":false}}
```

```json
{"v":1,"type":"stream","name":"control.drive","data":{"sessionId":"s17","seq":105,"x":350,"y":800}}
```

Candidate normalized integer axes −1000..+1000, +Y forward, +X right (confirm convention with existing controls). Firmware owns mixing, dead zone, calibration, speed and acceleration limits; no raw PWM in product protocol. No individual ACK needed for each drive update. Ensure queued/delayed input cannot extend motion indefinitely; define freshness and bounded transport age, sequence wraparound and session invalidation before release.

| Parameter | Starting target, not validated |
|---|---|
| Remote update | 20–50 ms |
| App update | 50–100 ms |
| Remote lease | 200 ms |
| App lease | 300 ms |
| Safety supervision | 10 ms |

ESP-NOW compact binary logical fields: version, packet type, session, sequence, joystick X/Y, button flags, battery. Canonical shared definitions for ESP32/ESP8266; explicitly serialize fields instead of relying on compiler struct layout. Define exact byte order, widths, packet length, pairing authentication, anti-replay, wraparound and button semantics after inspecting existing code and hardware. Validate paired sender, integrity and session before control. Remote reports input; robot authorizes. Remote connection alone never captures control.

Disconnect: stop dependent manual motion; continue locally authorized autonomous activities if safe; discard incomplete uploads; no reconnect auto-run. Safety output gate overrides all paths. Measure real worst-case stop time and braking distance under queue pressure, BLE/ESP-NOW coexistence, flash writes and sensor delays before demo.

## 8. Telemetry

Vital status starts automatically on a P3 connection after successful local sync of the whole authorized roster. Sensor delivery requires a subscription and app Free Ride ownership. Both groups use bounded rates and freshness/validity metadata. Candidate rates (display only): status 1 Hz; distance 5–10 Hz; IMU and line 10 Hz; motion 5–10 Hz; diagnostics on request/low rate. Internal safety sampling is independent. Units: mm, degrees, degrees/s, m/s², mV, percent, ms, normalized joystick integer, RGB 0–255. Invalid/stale/unavailable is distinct from zero; remote battery includes link/freshness. Use monotonic uptime and sequence (define wraparound); no assumption of wall-clock time.

```json
{"v":1,"type":"stream","name":"telemetry.status","data":{"seq":804,"uptimeMs":152300,"robotBatteryPct":74,"remoteConnected":false,"remoteBatteryPct":null,"remoteBatteryAgeMs":null}}
```

## 9. Persistent synchronization

The P3 Companion contract in the firmware repository’s `contracts/product/COMPANION.md` defines the link, profile switch and sync messages. On reconnect, pull both authorized children at one pinned revision with independent per-child cursors. A card switch does not change the attribution of pages already in flight. Local finish starts status telemetry. Cloud acknowledgement remains separate.

Robot is authoritative for per-child mission best stars, unlocks, pet score and saved executable programs. Backend owns identity and authorized associations. App coordinates sync and IndexedDB pending uploads, not awards. Robot commits result before publishing completion. Capture immutable attempt/profile identity. Persistent record identities, revision and reset generation distinguish retries, deletion and reset. Bounded change journal plus authoritative snapshot fallback; no requirement to store every ephemeral sensor event.

Candidate flow: query generation/revision → pull changes after cursor → if history unavailable request consistent snapshot → validate ownership/profile/generation → apply idempotently to local cache → persist pending cloud upload → backend upsert with deduplication and revision guard → confirm cloud persistence. Local receipt ACK and cloud persistence ACK are distinct. Robot never discards authoritative state on ACK. Define pagination and consistent snapshot boundary, durable cursor, tombstones, retry after interruption, and journal truncation policy; if full history is required for Journal, retain necessary summary/records outside disposable change journal. Do not merge stale generation into current records. Best stars capped at three; latest authoritative pet revision may decrease. Do not use timestamps alone to resolve conflicts. Deletion, ownership transfer, factory reset and restore require explicit authorized workflow and reconciliation of partial operations. Cloud restore is not normal sync.

## 10. Binary Blocks transfer

Retain existing binary service and VM foundation; verify exact framing against source. Editable source, bytecode and versioned metadata travel as appropriate. Transfer lifecycle: explicit begin with identity, length, compatibility and integrity metadata → bounded chunks and progress → validation (size, opcode version, bytecode structure, limits, active child and allowed feature) → atomic commit → explicit run command → execution events/terminal outcome. Incomplete or invalid transfer preserves prior saved program. Opening editor or upload alone never runs or captures control. Enforce curriculum on robot, including constrained 2.6 editor and full editor only after Licence. VM routes through shared services and safety gate. Preserve opcode numbering, canonical spec and golden fixtures. Exact transfer IDs, checksums, chunk sizes, timeout, source serialization and bytecode mapping are pending.

## 11. Version negotiation and contract distribution

Independent firmware, app, product protocol, remote packet and Blocks language versions. Semantic versioning: breaking semantics major, backward-compatible additions minor, compatible fixes patch. Handshake candidate includes stable device ID (protected where appropriate), firmware version, hardware revision, protocol and Blocks versions and capabilities. Major match alone insufficient; required capabilities and tested compatibility range must agree. Capabilities are hardware/software support, not child unlocks. Unknown optional fields handling must be specified in schemas.

Firmware canonical contracts/: VERSION, product messages/errors/capabilities/schemas, remote packet spec, fixtures valid/invalid, generation/validation tools. Blocks canonical opcode spec stays in blocks/spec. UI contracts/ pins exact bundle version with generated TS definitions and fixtures; sync script verifies provenance and drift. Human-readable PROTOCOLS defines semantics. Start with simple pinned artifacts and scripts; avoid custom compiler infrastructure until justified. Contract change reviewed by both developers, canonical update, generated artifacts and fixtures, release/pin, compatibility CI; coordinated PRs identify compatible release pairs.

## 12. Required contract and integration tests

- Valid/unknown/malformed/oversized/fragmented/coalesced JSON; serialized fragments, queue overflow, disconnect cleanup.
- Duplicate durable requests and interrupted operations; no duplicate attempts or stars; state recovery after missed event.
- Unauthorized client, invalid profile, locked editor, version/capability mismatch, malformed ESP-NOW and replayed packets.
- Lost release, app background, remote loss, stale session, takeover, reconnect, head stop, safety fault and congestion; verify hardware deadline rather than assuming transport delivery.
- Interrupted/corrupt program transfer, prior program preserved, explicit run only, VM safety and profile isolation.
- Telemetry validity/freshness and subscription bounds; simulator and real device use same contract fixtures.
- Offline mission → reboot → reconnect → correct child result, repeated sync, internet loss and upload retry; two-child switch and reset generation.

## 13. Freeze checklist / limitations

Before affected implementation, confirm existing GATT UUIDs and characteristics, actual MTU/pacing, ESP-NOW packet layout and button mapping, auth/claim security, exact schemas and error semantics, session freshness/expiry, measured safety timing, sync record and cursor formats, storage capacities, Blocks transfer and version compatibility. Finalize machine-readable artifacts and positive/negative fixtures in firmware repo; UI consumes pinned version. This document records approved design direction and illustrative examples, not a claim of verified wire compatibility. No source files, devices or repositories were modified or tested during consolidation.
