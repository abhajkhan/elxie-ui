# Gameplay and sync decision register

**17 December 2026 · Product review for Milestone 1**

Use this alongside the [robot data plan](GAME_DATA_AND_SYNC.md), [mission acceptance table](ADVENTURE_MISSIONS.md#milestone-1-acceptance) and [implementation gates](../core-docs/IMPLEMENTATION_PLAN.md). The IDs below are local review references. They do not define firmware fields or commands.

## Decisions explicitly left open

On 17 December the product owner asked to keep **D1, D2 and D3 open for review**. No option below has been selected. Agree the information the app needs before firmware freezes affected schemas. Record the decision, date, affected task and shared fixture here when confirmed.

### D1 · Which star details should the child see?

**Before P2.1 progress fixtures and P4.1–P4.2.** The approved minimum is the robot's best count for each mission, capped at three. One star completes the mission. A replay keeps the best.

- **Count only.** Adventure and Journal can show two stars but cannot say whether the second mark reflects another approach or a bonus.
- **Individual goal marks as well.** ELXIE must track and synchronize the relevant goal evidence or outcomes. Decide whether marks accumulate across attempts, which combinations qualify and how a bonus earned first appears. Firmware still owns the total.

**Review case:** A child completes a mission with the bonus on Monday and tries another method on Tuesday. What do the three marks show after each run? Until resolved, never invent goal identities or OR-merge flags in the app.

### D2 · Which learning history survives a full robot journal?

**Before P3.2 and P3.5.** Durable current progress and recovery after missed changes are required. The bounded sync journal alone cannot guarantee a complete learning history.

| Option | Parent and Journal experience | Firmware and sync impact |
| --- | --- | --- |
| Achievements only | Recent newly earned results. No reliable practice frequency. | Keep achievement facts and enough ordering information for the approved view. |
| Recent results per child | Show a limited list including selected replays. | Define included outcomes, capacity, eviction and snapshot recovery separately from sync history. |
| Every attempt | Potentially show retries and longer practice history. | Requires a storage and offline retention feasibility review, including overflow and deletion. |

**Review case:** After many offline replays without new stars, what should a parent see? Decide whether dates, counts, discoveries or just ordering are required. A receipt time cannot establish when play occurred. Confirm how the Journal represents gaps.

### D3 · What makes the optional 2.6 edit successful?

**Before P6.3–P6.4.** The physical checkride requires reaching the target without entering the rock square. The app bonus involves changing one block, sending it and explicitly running the edited program. The core does not specify a second target success for the bonus.

With the stated start heading and grid, a route needs at least three forward moves and two quarter turns. The rock rules out moving forward first. That leaves only **Right → Forward → Left → Forward → Forward** within five instructions. A different five-instruction route to the same target cannot be assumed.

- Should a changed program that finishes safely qualify even if it misses the target?
- If the target must be reached again, which constraint should the team revisit? Changing the physical layout or five-card limit would require explicit approval.
- Which edits count, and what should happen after a cancelled, blocked or rejected run? Define a separate achievable second-star criterion too.

The UI needs an accurate goal and outcome message. Firmware needs the source comparison and terminal evaluation rule. Keep the physical checkride, transfer acceptance, execution and award separate.

## Other questions for product review

These questions affect both the app and firmware. Review each before the cited work. No default answer is implied.

| ID and gate | Question for the product owner | What changes across the boundary |
| --- | --- | --- |
| D4 · P3.1–P3.4 | Before any link exists, or on an unknown card, what play is allowed and what should the parent see? How does an interrupted link resume? | Device association states, permitted actions, setup prompts and recovery. Never credit the first slot by default. |
| D5 · P3.2–P3.5 | What survives unlinking, child removal, card replacement, robot transfer or reset? Which records may a parent explicitly restore? | Confirmation screens, pending operations, deletion markers, new generation handling and recovery of partial changes. |
| D6 · P4–P5 | How does a child start or replay Adventure 1 physically? Does the connected screen show just phase and result, or live rounds, hints and retry reasons too? | Physical input routing, permitted live events and what the app displays after reconnect. No assumed app start command. |
| D7 · P6.1–P6.4 | Which 2.6 source should open after a replay or reboot? What happens when a draft and saved program differ? Which source or saved versions need cloud backup? | Source selection, retrieval, version comparison, replacement prompts and storage. An uploaded draft never runs automatically. |
| D8 · P5.2 | What are the initial pet score, eligible actions, increments, inactivity interval, sleep timing and acceptable loss after abrupt power failure? | Firmware timing and persistence, display refresh and reboot expectations. The phone never advances or decays the score. |
| D9 · P4.2/P7.1 | How should Home recommend a next mission, how are completed adventures counted, and what earns a Journal discovery? | Determines whether local presentation can use current grants and progress or whether additional robot facts must survive sync. |
| D10 · P2.1/P4 | How should a curriculum mismatch appear? Which mission text or edit actions remain available when a definition is unknown? | Shared versioned definitions are approved. The version's placement, compatibility policy and UI fallback need agreement. |

## Second-star workshop

The following are **ideas from the earlier review**, not acceptance criteria. For each mission, decide what constitutes another method, how ELXIE can observe it, whether evidence must survive power-off and what happens if a different child plays between attempts. Include only approved outcomes in D1.

| Mission | Candidate or gap to review |
| --- | --- |
| 1.1 | Start in a different direction. Decide which earlier successful run to compare against. |
| 1.2 | Reverse on GO. Distinguish this from the three-round streak bonus. |
| 1.3 | Reverse park if the available sensing can verify it. |
| 1.4 | Try another target distance. Define how ELXIE knows the selected target. |
| 2.1 | Run a different three-card dance. Define how sequences differ. |
| 2.2 | Reorder twice. Distinguish edits from the two-dance bonus. |
| 2.3 | Consider a turn. Verify feasibility within five cards and whether turning after arrival counts. |
| 2.4 | Select a goal distinct from confirming two secret programs. |
| 2.5 | Reserve the second route for the bonus. Choose another observable method without rewarding fewer cards. |
| 2.6 | Choose an observable method that works within the grid constraints in D3. |

### Later curriculum backlog

Keep these earlier ideas available for later review. They add no required Milestone 1 payloads.

| Missions | Deferred questions |
| --- | --- |
| 3.1–3.2 | Stops at two distances and six correct freezes are candidates. Decide whether improved accuracy qualifies as another method. |
| 3.3–3.5 | Consider changed trigger distance, two non-stop actions and a different guard rule. Define rule representation, trigger evidence and limits before implementation. Bat Ears cannot identify distinct objects in 3.1 or 3.3. Review confirmation versus a measurable substitute. |
| 4.1–4.4 | Review opposite direction, reverse lap, changed road and different repair. Define follow time, length, fault evidence and how to recognize a changed layout. |
| 4.5–4.7 | Review three speed trials, a distinct 4.6 goal and a second road design. Determine which comparisons survive across days and how to count curves. No reward for speed. |

## Already settled by the core documents

| Baseline | Source |
| --- | --- |
| One robot initially, up to two children, mandatory physical card per child, chooser on launch, last active profile restored and phone selection independent | [Core §§3–4](../core-docs/ELXIE_CORE.md), [Architecture ADR-024, 040–042](../core-docs/ARCHITECTURE.md) |
| Robot owns progression, pet state and executable programs. The backend owns identity and authorized links. | [Architecture §§2, 6](../core-docs/ARCHITECTURE.md) |
| Free Ride after setup, one star completes, checkride opens the next shipped adventure, Feed Me after 1.4, self-confirmation in 2.4, second route bonus in 2.5 | [Core §5](../core-docs/ELXIE_CORE.md), [Architecture §7](../core-docs/ARCHITECTURE.md) |
| Per-child pet score 0–100. Only the active child's powered-on awake inactivity causes decay. No decay while playing, sleeping, charging or off. | [Architecture §5 and ADR-025](../core-docs/ARCHITECTURE.md) |
| Durable snapshots plus bounded change journal, revision and generation guards, separate receipt and cloud confirmation, explicit recovery | [Protocols §9](../core-docs/PROTOCOLS.md) |
| Constrained 2.6 editor, binary transfer, explicit authorized execution, later miniature rule builder, full editor after Licence | [Protocols §10](../core-docs/PROTOCOLS.md), [Implementation plan P6.4](../core-docs/IMPLEMENTATION_PLAN.md) |

## Joint engineering checks

- **P1–P2** — Verify hardware capabilities, stop behaviour, actual GATT characteristics, framing, limits, freshness, session authorization, version negotiation and errors. Test valid and invalid fixtures against both adapters. Timing proposals are unverified.
- **P3** — Review claim and offline access with the security design. Verify actual card identities, storage capacity, recovery, revision scope, snapshot pagination, deletion, cursor persistence, acknowledgement semantics and journal truncation. Do not pick capacities from the earlier estimates.
- **P4–P6** — Validate spin recognition, GO/STOP windows, garage tolerance, delivery distance and gentle stopping. Test 20 cm and 25 cm mats, turns, grid drift, card allocation, VM mapping and transfer limits on hardware. Product must review changes that alter goals or visible behaviour.
- **Before integration** — Firmware releases schemas and positive/negative fixtures. UI pins a compatible version. Gameplay, app and firmware reviewers record the agreed meaning, version and evidence. The [baseline report](../core-docs/BASELINE_VERIFICATION.md) does not validate the new data flow.
