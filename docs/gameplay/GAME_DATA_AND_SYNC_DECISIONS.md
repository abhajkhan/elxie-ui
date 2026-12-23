# Gameplay and sync decision register

**17 December 2026 · Product review for Milestone 1**

Use this alongside the [robot data plan](GAME_DATA_AND_SYNC.md), [mission acceptance table](ADVENTURE_MISSIONS.md#milestone-1-acceptance) and [implementation gates](../core-docs/IMPLEMENTATION_PLAN.md). The IDs below are local review references. They do not define firmware fields or commands.

## Product decisions

D1 and D2 were confirmed on 18 December 2026. D3A confirms the physical puzzle. D3B covers how to earn the bonus.

### D1 · Which star details should the child see?

**Approved 18 December 2026 · Option B · P2.1, P4.1 and P4.2**

ELXIE remembers each earned objective separately for each child and mission. Completion, another approach and the bonus each count once. A child can earn the bonus before trying another approach. Earned marks survive replays, profile switches and power cycles. ELXIE determines the total, capped at three. Adventure and Journal show the robot-confirmed marks and total. The app must never guess objective identities from a count or combine results independently.

**Shared test case for P2.1** (firmware fixture pending)

| Event | Completion | Another approach | Bonus | Total |
| --- | --- | --- | --- | --- |
| Monday, child A completes the mission with the bonus | Earned | Pending | Earned | 2/3 |
| Tuesday, child A succeeds another way without repeating the bonus | Earned | Earned | Earned | 3/3 |
| Replay or duplicate sync with no new objective | Earned | Earned | Earned | 3/3 |

Child B's progress stays unchanged. The mission-specific criteria for another approach remain open in the second-star workshop. D2 covers retention of past attempts.

### D2 · Which learning history survives a full robot journal?

**Approved 18 December 2026 · Option A for Milestone 1 · P3.2 and P3.5**

Retain achievements per child, including mission completion, individual objectives under D1, best stars, unlocks and rewards. Recent learning can show confirmed achievements in known order. Do not infer practice frequency or play dates from sync times. An absence of new achievements does not mean the child did not play.

Milestone 1 does not collect a practice history or usage statistics. This does not remove operational records needed for reliable sync, duplicate protection or evaluating objectives.

**Shared test case for P3.2 and P3.5** (fixture pending)

A child earns all three marks, then replays offline without earning anything new until the robot’s change journal fills. After reconnecting, the app recovers all three marks from the robot’s snapshot, with no duplicate awards. Neither the parent dashboard nor the Journal reports a guessed attempt count.

**Future scope · Gameplay usage data**

Plan for detailed attempt and replay history, retries, successes, practice frequency, cumulative statistics and learning trends. Before collection begins, review reliable timing, offline capacity, retention, deletion, privacy and how to show gaps. Decide which details should be available to parents and children. Earlier practice that was never recorded cannot be reconstructed later.

### D3A · Dodge the Rock physical puzzle

**Approved 18 December 2026 · Option A · P6.3**

In Adventure 2 the child inserts real instruction cards into ELXIE one at a time, in order, then uses Go on ELXIE to execute the sequence. The phone never supplies the physical card choices.

In 2.6 the rock is one square directly ahead. The target is one square ahead and one right of the start. Turns rotate in place.

- Completion requires reaching the target without entering the rock square. The four cards are Right → Forward → Left → Forward.
- The second objective requires a successful physical run with a fifth celebration card (Beep, Happy or Spin) executed after arrival. Insert all five before Go. The fifth card is optional for completion.

**Example** A child inserts the four movement cards followed by Beep, then uses Go. ELXIE reaches the target safely and beeps. Both physical objectives are satisfied in that run without a phone.

### D3B · Does the optional 2.6 bonus use the separate editor?

Option A included adding or changing the final celebration in the limited editor, sending the program and explicitly running it successfully. Confirm whether that separate exercise remains or the third objective should also use only inserted cards. Keep physical results independent of this decision. If the editor remains, define interrupted, blocked and rejected outcomes before P6.4.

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
| One robot initially, up to two children, mandatory physical card per child, chooser on launch. The connected app follows the robot's restored active child and later card changes. Reconnect pulls both children in the background. Successful local sync starts status telemetry automatically. | [Core §§3–4, 7](../core-docs/ELXIE_CORE.md), [Protocols §§3, 8–9](../core-docs/PROTOCOLS.md) |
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
