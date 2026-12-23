# Game data and synchronisation

**17 December 2026 · Milestone 1 data plan · Wire contract pending**

Start with **1.1 Zoom Zoom**. After the phone disconnects, a child completes 1.1 on the robot. ELXIE reboots. On reconnect, Home, Adventure and the backend must show exactly one result for the child who played, even if another child now has the phone. Repeat with the second child before expanding the curriculum.

This guide describes the information the app needs and where it comes from. The tables describe logical records. Field names, nesting, packet boundaries, enum values and storage formats require joint review. See the [decision register](GAME_DATA_AND_SYNC_DECISIONS.md) before adding fields or changing behaviour.

## 1. Scope and sources

| Source | How to use it |
| --- | --- |
| [ELXIE Core](../core-docs/ELXIE_CORE.md) §§2–7, 12–13 | Product scope, physical play, mission goals and demo criteria. The [architecture](../core-docs/ARCHITECTURE.md) §1 confirms the approved baseline despite the draft header. |
| [Architecture](../core-docs/ARCHITECTURE.md) §§5–8, 10 | Approved ownership, profile switching, persistence, progression and program rules. ADRs take precedence over earlier proposals. |
| [Protocols](../core-docs/PROTOCOLS.md) §§3–6, 8–13 | Approved communication semantics. Examples and operation names are candidates. Firmware owns the versioned contract and fixtures. |
| [Implementation plan](../core-docs/IMPLEMENTATION_PLAN.md) §§4–8 | Proposed task sequence, dependencies, validation gates and decision deadlines. |
| [System audit](../core-docs/SYSTEM_AUDIT.md) §§4, 9–10 and [baseline verification](../core-docs/BASELINE_VERIFICATION.md) | Integration risks and historical evidence. Passing builds do not establish physical accuracy, authorized BLE operation or offline recovery. |

**Milestone 1** covers one robot per parent account, up to two children, Adventures 1–2, 10 playable missions and up to 30 stars per child. The limited 2.6 experience is required for delivery and optional for the child. Free Ride is available from Home after setup. Adventures 3–4 remain locked previews if shown. The full [catalogue](ADVENTURE_MISSIONS.md) has 22 missions and 66 possible stars. The rule builder, Licence, full editor and weekly features are later work.

The [companion plan](../planning/COMPANION_APP_DEVELOPMENT_PLAN.md) provides background; the firmware-owned [product contract](../../../elxie-firmware/contracts/product/COMPANION.md) and fixtures define the current wire protocol. Retire the previous assumptions of event-only sync, OR-merging three flags, a fixed 512-event log, automatic first-slot attribution and JSON program upload. Keep legacy game results and browser progress separate. Never import them as physical mission awards.

## 2. Ownership and identity

| Authority | Facts | App responsibility |
| --- | --- | --- |
| Clerk and backend | Google parent session, account, robot ownership, child identity and approved physical card link | Check ownership and authorization on the server for every read and write. Reconcile the durable link on ELXIE. |
| ELXIE | Active physical profile, activity, attempt, safety, motion owner, device state and readings | Observe via an authorized device session. Remote input and remote battery reach the app through ELXIE. |
| ELXIE, persistent per child | Mission results, best stars, unlocks, rewards, pet state and saved executable programs | Cache and synchronize authorized copies. Only ELXIE evaluates results and grants access. |
| App | Selected profile, navigation, editable drafts and local sync status | Keep separate from physical selection, saved executable state and cloud confirmation. |

Use stable identities for robot, profile, card, mission, attempt and program. A slot number, nickname, printed animal, BLE address or current app selection cannot identify a result. Keep card values opaque. Keep mission IDs such as `1.1` as strings. The [current profile helper](../../lib/robot/RobotLink.ts) contains provisional card IDs and a first-child fallback. Neither establishes ownership or attribution.

Show the chooser on launch, including single-child families. Each child needs a linked card. On connect, open the backend profile matching ELXIE's active child. When ELXIE commits a card change, show a popup and open that child. If the active ID is absent or unknown, show a prompt without picking a fallback child. A physical switch stops motion, revokes control, cancels unfinished activity, commits the previous state and loads the new child atomically or rejects safely. A late result keeps its original attempt and profile. Restore the last active profile on boot without resuming movement.

First use without a link, unknown cards, interrupted linking and reassignment need [product review](GAME_DATA_AND_SYNC_DECISIONS.md). Do not guess a child, create anonymous credits for later assignment or transfer progress on a card match alone.

## 3. Robot data the app consumes

Read each row as a consumer requirement. A single snapshot may supply several rows. **Durable** facts must be recoverable after normal reboot and missed notifications. **Live** facts expire. **Local** values come from the app or backend. A blank or unavailable value carries no implied zero.

| Logical record | Minimum information the app needs | Lifetime and use |
| --- | --- | --- |
| Compatibility and access | Supported product protocol, firmware and Blocks compatibility, available features, authorization outcome and protected robot identity | Establish on each connection. Disable incompatible features. Hardware support alone never grants a child access. |
| Profile association | Authorized profile and card identities, association outcome, active physical profile or explicit absence | Durable link and last active child. Refresh after linking, physical switch and reconnect. Names and account permissions come from the backend. |
| Device state | Lifecycle, activity and phase, motion owner, link status, power and safety restrictions | Live snapshot and updates for Home, Free Ride and controls. Keep activity independent of BLE connectivity. |
| Attempt | Immutable attempt, profile and mission identities, lifecycle phase, outcome when known | Live while playing. ELXIE commits results before completion. Reconcile after loss. D2 defers practice history and usage analytics beyond Milestone 1. |
| Mission progress | Stable profile and mission identity, best stars from 0 to 3, authoritative revision and generation context | Durable. One star completes a mission. Retain the best on replay. Under D1, ELXIE retains and synchronizes individual goal marks earned across attempts, including a bonus before another approach. |
| Progression | Robot-confirmed adventure access, rewards and unlocked programming experiences for that child | Durable. Reflect the robot's grants within the shipped curriculum. Never award through a local calculation. |
| Pet state | Profile identity, score from 0 to 100 percent and authoritative revision in the current generation | Durable per child. Apply a newer lower value too. Never use score as a gate. Persistence window remains open. |
| Saved program | Profile and program identity, versioned metadata, compatibility, saved revision and availability of editable source | Durable on robot. Programs needs the authorized list and the relevant ordered source for 2.6. Exact retrieval and backup scope remain open. |
| Transfer and execution | Correlation to the program and operation, transfer progress, validation and save outcome, separate run state and terminal outcome or error | Reconcile uncertain outcomes before offering another run. Save confirmation alone cannot establish that the program ran. |
| Telemetry | Robot and remote battery with separate validity and link context, supported sensor readings with units, validity and sample freshness | Status starts automatically after successful local sync for both linked children. Subscribe to sensors in Free Ride. Never use display samples to score a mission. |
| Sync boundary | Robot identity, reset generation, authoritative revision, change availability, continuation or snapshot boundary, durable record identities and deletion information | Recoverable via authorized sync. Exact cursor, pagination, removal and acknowledgement representations require contract review. |

Carry identity and revision context in the record or its validated enclosing response. Exact revision scope and ordering must be defined in the shared contract. Candidate operation families are listed in [Protocols §6](../core-docs/PROTOCOLS.md#6-candidate-operation-inventory). No UI component should construct messages.

### How the app groups records

This is a proposed app-side organization for review. It illustrates how to join records without assigning packet fields or database keys. Keep account and environment boundaries around every cached view, pending upload and draft.

| Scope | Group together | Keep separate |
| --- | --- | --- |
| Robot and reset generation | Authorized device identity, sync boundary and current replica | Earlier generations and any previous owner |
| Robot, generation and profile | Progression, pet record and saved program index | Selected screen, active robot profile and app drafts |
| Profile and mission within that scope | One current best result per mission, joined to versioned local content | Use immutable attempt identities for reconciliation. No practice history in Milestone 1. |
| Profile and program within that scope | Last confirmed saved revision, source reference and compatibility | Local edits, in-flight transfer and each explicit run |
| Connection and subscription | Latest valid sample, sequence, uptime and observed freshness | Durable gameplay and cloud upload position |

**Worked example for 1.1.** Suppose ELXIE reports a committed attempt for child A with one star. The app is viewing B and ELXIE now reports B as active. Update A's 1.1 summary and queue A's durable change. Leave B's progress and celebration state untouched. When the same change arrives in a later pull, the result still counts once. If a snapshot contains only the best result, update the summary without inventing a historical attempt. A later, distinct replay can be a new attempt without increasing the best count.

### What each screen builds

| Screen | Combine these facts | Missing data or restrictions |
| --- | --- | --- |
| Profile chooser | Backend profiles and card artwork, confirmed link state, app selection, robot active profile | Show link status. Selecting a tile does not switch the robot. The connected child view follows robot state at connect and on card changes. |
| Home | Selected child, physical child, both batteries, pet score, confirmed access and mission summaries | Offer Free Ride after setup. A suggested next mission is guidance only. Its selection rule is open. |
| Adventure | Versioned local mission text, goals, setup and hints joined by stable mission ID to robot progress and grants | All missions in an unlocked adventure are available. A preview, hint or app visit cannot complete one. Show unknown results without reinterpreting their meaning. |
| Programs | Profile access, saved metadata, available source, local drafts and transfer/run status | Keep full Blocks locked until Licence. Disable sending or running on mismatch, missing permission, incompatible version or unsafe state. |
| Journal | Confirmed completion, best stars and robot rewards joined to local stamp artwork and learning text | Never infer which extra goal was earned from a count. Show the robot-confirmed goal marks under D1. Show achievements only under D2. Discoveries remain open under D9. |
| Grown-ups | Server-owned family, connection and batteries, per-child summaries, recent achievements, pending uploads and last confirmed sync | Manual sync uses the reconnect path. Distinguish missing history from no play. Require parent authorization for management. |
| Home → Free Ride | Current authorized session, activity, owner, safety restrictions and valid subscribed samples | Show stale or unavailable readings explicitly. Connection or opening an editor cannot acquire control. |

For a complete current Milestone 1 snapshot, count distinct completed missions and sum each mission's best stars once. Display progress against 10 missions and 30 stars. Count unlocked adventures from robot grants. Label a completed-adventure metric separately if its definition is approved. A partial page cannot establish missing mission values or a final total. Keep the last complete view while a replacement snapshot is arriving.

## 4. Connection and live state

1. Discover services and subscribe, then negotiate versions and capabilities. Expose minimal handshake information before authorization. Verify account, claim, device session and permitted profile scope separately. The exact claim, offline access and revocation mechanism is a P3.1 gate.
2. Read protected device state and open the active child. Reconcile links and start section 5 for both authorized linked children in the background. The robot starts vital status after a successful local finish for the whole roster. Subscribe to sensors when opening Free Ride. Restore that subscription after reconnect if the page is still open.
3. Treat notifications as updates to the appropriate state. A mission notification can trigger refresh. Reconcile a missed, duplicate or out-of-order event against durable records. A command response may mean acceptance only.
4. On disconnect mark live values stale, discard incomplete frames and stop dependent manual control. Never replay motion or run requests automatically. A locally authorized autonomous activity may continue when safe. Query the actual state on reconnect.

Product messages use bounded newline-delimited JSON over BLE. Blocks transfer uses the separate binary service. Use the shared device client for simulation and hardware, with transport, validation and domain mapping outside React. Firmware owns motion leases and the safety gate. Free Ride requires explicit control acquisition and fresh input. Release, cancellation, backgrounding and screen exit request a stop. Local robot expiry remains necessary even if the request is lost.

The product channel encodes and validates outgoing commands and streams. The GATT transport assembles bounded UTF-8 lines, then the channel parses each line once, correlates replies by ID, and routes validated events and streams by name. Product BLE has no legacy envelope or identity fallback. The protected-state reader can reconcile state and card changes on an authorized connection. Until the claim and session handshake is defined, P3 capability discovery stops before requesting protected state. Devices without P3 capabilities use the namespaced P2 product operations.

For display use the contract units, including percent, mV, mm, degrees and ms as applicable. A disconnected remote has unavailable current battery even if the robot is online. Use sequence and monotonic uptime for sample freshness within their defined scope. Do not rely on wall time, use stale telemetry for actuation or persist sensor streams as learning history.

## 5. Durable sync and recovery

The robot keeps recoverable versioned state and a bounded persistent change journal. The phone uses IndexedDB for cached records, a durable sync position and pending cloud work. The backend stores authorized copies in MongoDB. The firmware-owned `contracts/product/COMPANION.md` and `messages.json` define the mission sync wire contract. Collection layouts and flash sizes are implementation decisions.

1. **Commit on ELXIE.** Bind an attempt to its original child and mission. Persist the outcome and resulting progression before publishing completion. Preserve the last valid state on write failure. A notification is never the sole copy.
2. **Establish scope.** On connect, reconnect or manual sync, send the cached generation and per-child cursors with `sync.begin`. Validate the returned profile roster and pinned revision before applying records.
3. **Pull changes or recover.** Request changes after the last durable cursor. On first sync, unavailable history or a gap, request a consistent snapshot. Stage all pages against the same boundary. If that boundary changes incompatibly, restart the read. After installing it, pull changes newer than the boundary.
4. **Persist locally.** Validate identity, generation, revision and record shape. Save the full roster's accepted changes, cursors and pending uploads before sending `sync.finish`. This starts vital status telemetry on the connection. Keep pending uploads through reload, power loss and offline use.
5. **Confirm separately.** Send pending work over HTTPS. The backend rechecks ownership and profile association, deduplicates durable identities and guards revisions. Send `sync.ackCloud` for each child's confirmed revision. Remove only confirmed pending work. Neither acknowledgement erases robot authority.
6. **Reconcile.** Refresh authorized views, keep newer unuploaded robot values visible and surface unresolved conflicts. Do not overwrite ELXIE from a cache or cloud copy. No automatic restore.

| Failure or conflict | Expected result |
| --- | --- |
| Duplicate page, event or lost upload response | Reapplying the same durable result has no additional effect. Retry safe persistence operations only. |
| Older record arrives after a newer one | Ignore stale revisions within the defined scope. Equal revision with conflicting content needs reconciliation. Never resolve by timestamp alone. |
| Journal wraps while offline | Recover current authoritative state by snapshot. Under D2, preserve earned achievements. A snapshot cannot reconstruct discarded individual attempts. |
| Profile changes during sync | Keep each record with its original profile. Refresh current selection context separately. Reject unauthorized or unresolved associations. |
| Pet score changes from 72 to 68 at a later revision | Display 68. For a lower-scoring mission replay, display the robot's retained best. These records have different semantics. |
| Deletion, reset generation change or ownership transfer | Stop applying old work to current records. Isolate incompatible pending items, verify authority and obtain a fresh baseline. Require explicit authorized reconciliation for removal, transfer or restore. |
| Phone is offline but connected to ELXIE | Allow authorized local sync, label pending cloud work and retry on reconnection. Never report cloud success early. |

**Freshness and delivery are independent.** A live robot value can still be waiting for cloud sync. A cloud-confirmed value can be stale while the robot is disconnected. Display live, last known with observation time, or unavailable separately from pending, confirmed or failed upload. Track local receipt and last cloud confirmation separately. Do not present a phone receipt time as the time a child played.

## 6. Mission and program boundary

Use the [mission acceptance table](ADVENTURE_MISSIONS.md#milestone-1-acceptance) for all ten missions. Firmware owns raw observations, calibration, attempts and comparison evidence. The app needs outcomes and current progress. Optional live counters, hint timing, history and cross-attempt evidence must be reviewed before exposing extra data.

For **2.6**, the physical mission works offline without the phone. The child inserts Right, Forward, Left, Forward and optionally a fifth celebration card into ELXIE before Go. ELXIE evaluates arrival and the physical celebration independently of the phone. The following flow applies only if D3B retains the separate editor bonus.

1. Confirm the matching child, curriculum access, device capabilities and compatible program version. Retrieve the applicable ordered physical card source. D3 and D7 determine which source and what qualifies as a change.
2. Show only constrained card instructions. Preserve source order, editable source, bytecode and versioned metadata. Keep unsent drafts separate from robot-saved programs.
3. Begin a bounded binary transfer with identity, length, compatibility and integrity context. Validate chunks, code and limits, active child and permissions on ELXIE. Commit atomically. Preserve the prior program if interrupted or rejected.
4. Require a separate explicit authorized run. Report execution and terminal outcome independently of transfer. After connection loss query state before another action. Saved programs must work offline within their permitted mode.
5. Only robot-confirmed progress can update stars. An editor run cannot substitute for the physical celebration card. Never unlock the full editor through this flow.

## 7. Delivery and verification

| Plan tasks | Evidence required |
| --- | --- |
| P2.1–P2.4 | Firmware publishes versioned schemas, errors, compatibility and valid/invalid fixtures. UI pins the release and runs the same fixtures through BLE and simulation adapters. Test fragmented frames, malformed input, unauthorized reads and missing capabilities. |
| P3.1–P3.5 | Verify claim, mandatory linking, profile isolation, partial writes, durable cursors, missed events, duplicate pages, interrupted snapshots, offline uploads and old-generation rejection. |
| P4.1–P4.3 | Complete the two-child physical 1.1 test below. This is the gate for curriculum expansion. |
| P5–P6 | Verify Adventure 1 and Feed Me, pet persistence and decay, card routing, calibrated grid estimates, constrained editing, interrupted replacement and explicit execution. |
| P7–P8 | Verify all views, stale readings, both batteries, manual sync, permissions, actual Android BLE, motion safety and ten physical missions on matched releases. |

**First integration test.** Sign in, claim and link two profiles. Disconnect the phone and internet. Complete 1.1 with the remote as child A, power-cycle ELXIE and verify the restored profile. Switch to B before syncing. With the app viewing B, reconnect without internet. Confirm A's result is stored once for A and pending, B is unchanged and no movement starts. Interrupt and retry the upload, restore internet and repeat manual sync. Confirm one durable result on the backend, the correct best stars and no new award on duplicate delivery. Repeat the offline run for B. Separately force a missed event and journal gap to exercise snapshot recovery.

Simulation must use isolated records and credentials. No simulated progress, developer unlocks or demo shortcuts may reach real records or production builds. Hardware safety, BLE compatibility and these end-to-end results remain unverified by this document.
