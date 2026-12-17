# Game data and synchronisation

**Status:** proposal for review, 17 December 2026. Nothing here is implemented yet.
**Sources:** *ELXIE Game Guide: From Unboxing to Level 22* (24 November 2026), the [mission catalogue](../../data/adventures.ts), the [development plan](../planning/COMPANION_APP_DEVELOPMENT_PLAN.md), the [JSON contract](../firmware/Communication_JSON_Contract.md) and the Blocks specification in `../elxie-firmware/blockcode/spec/`.

This document lists the data the 22 missions need, where each piece is stored and how it moves between ELXIE, the phone and the server. It also covers the four activities that use the app: the optional 2.6 bonus and the rule missions 3.3, 3.4 and 3.5.

It builds on Phases 1, 3, 5 and 7 of the development plan. Message names come from that plan. Fields marked *proposed* are new and need firmware agreement before anyone uses them. The firmware repository owns the protocol; this document does not change it.

## 1. Rules every structure follows

1. **ELXIE is the source of truth for play.** ELXIE checks each mission with its own sensors and records the result. The app and server store copies; they never award a star, unlock an adventure or mark a milestone.
2. **Progress only grows.** Each mission has three independent star flags. A flag that is set stays set, and every merge is a logical OR.
3. **Each event counts once.** Every result ELXIE records has a unique key, so repeated or out-of-order delivery leaves the totals unchanged.
4. **Children are identified by their profile card.** A card ID is an opaque string. Never parse it as a number or rely on its length.
5. **Every copy says how fresh it is.** Screens label data as *live*, *synced*, *waiting to sync* or *last known*.
6. **Test mode never touches real records.** Simulated progress is written only to the sandbox database.

## 2. Where the data lives

```mermaid
flowchart LR
  subgraph Robot["ELXIE (flash)"]
    P[Profile slots] --- M[Mission progress]
    M --- L[Event log]
    L --- S[Saved programs and rules]
  end
  subgraph Phone["Phone (IndexedDB)"]
    O[Outbox] --- C[Progress cache]
    C --- D[Drafts]
  end
  subgraph Server["Server (MongoDB)"]
    E[progress_events] --- MP[mission_progress]
    MP --- CH[children, robots, programs]
  end
  L -- "progress_events (BLE)" --> O
  O -- "POST /api/sync/events" --> E
  E -- "OR merge" --> MP
  MP -- "GET progress" --> C
  D -- "program_upload / rule_upload" --> S
```

| Data | Owner | Stored on | Copies |
| --- | --- | --- | --- |
| Mission content (the catalogue) | Product team | App code and firmware | Both read the same version number |
| Which child is playing | ELXIE | Robot flash | App shows it, never sets it |
| Stars, milestones, unlocks | ELXIE | Robot flash | Phone cache, server mirror |
| Event history | ELXIE, until acknowledged | Robot event log | Phone outbox, then server |
| Parent account, child names, robot ownership | Server | MongoDB | Phone cache |
| Card programs and rules being edited | Phone | IndexedDB drafts | Server `programs` (optional backup) |
| Programs and rules that run | ELXIE | Robot flash slots | — |

## 3. The mission catalogue (static content)

ELXIE and the app need the same description of every mission. The current [catalogue](../../data/adventures.ts) holds the child-facing preview text only. To run and check missions, each mission also needs the fields marked *new* below.

```ts
type MissionDefinition = {
  id: string;                 // "2.6"; dotted, kept as a string
  adventure: 1 | 2 | 3 | 4;
  order: number;              // 1–22 across the whole map
  checkride: boolean;         // new: true for 1.4, 2.6, 3.5, 4.7 (today: `challenge`)
  start: "elxie_invites" | "challenge_card";   // new
  challengeCardId?: string;   // new: opaque, for Adventures 2–4
  usesPhone: "no" | "required" | "bonus_only"; // new: 3.3–3.5 required, 2.6 bonus_only
  setup?: GridSetup;          // new: Card Magic layouts (section 4.2)
  check: CheckSpec;           // new: what ELXIE measures for each star
  // Existing preview text: name, say, job, materials, steps, hints, bonus, learn
};

type GridSetup = {
  grid: { columns: 4; rows: 4; squareCm: 20 | 25 };     // size still open
  start: { col: number; row: number; facing: "up" };
  pieces: { kind: "cake" | "star" | "rock" | "target" | "guess_token"; col: number; row: number }[];
};

type CheckSpec = {
  complete: Record<string, number | boolean | string>; // e.g. { rounds: 5 }
  another: Record<string, number | boolean | string> | "to_define";
  bonus: Record<string, number | boolean | string>;
};
```

Adventures and their gates are data too:

```ts
type AdventureDefinition = {
  number: 1 | 2 | 3 | 4;
  title: string;
  missionIds: string[];
  checkride: string;           // "1.4"
  unlockedBy: string | null;   // previous checkride, null for Adventure 1
  milestoneAfter: MilestoneId;
};

type MilestoneId = "wake_up" | "feed_me" | "cards_to_blocks" | "envelope" | "licence"
  | `weekly_${number}` | "my_mission";
```

ELXIE records each milestone itself when its trigger happens:

| Milestone | Trigger on ELXIE | What the child gets |
| --- | --- | --- |
| `wake_up` | First head pat that wakes ELXIE | Free Drive |
| `feed_me` | First instruction card fed after 1.4 is complete | Card mode, Adventure 2 |
| `cards_to_blocks` | 2.6 complete | Adventure 3 |
| `envelope` | 3.5 complete | Adventure 4 |
| `licence` | 4.7 complete | My Mission, weekly challenges, block coding |
| `weekly_<n>`, `my_mission` | Reported after the Licence (Phase 7) | — |

The catalogue carries a `version`. ELXIE reports the version it was built with in `device_info` *(proposed)*. When the versions differ, the app shows ELXIE's results and hides any mission text it does not recognise. It never re-scores them.

## 4. What ELXIE measures for each mission

ELXIE checks every mission itself. The tables list what it must count or measure, the threshold for each star, and the state it keeps during an attempt. Thresholds come from the Game Guide; values marked *open* are still undecided.

**★ Finish the mission. ★★ Finish it another way. ★★★ Bonus goal.**

The Game Guide defines ★★ only in general terms. For most missions, "another way" still needs a definition that ELXIE can check. The *suggested* entries below are starting points for that decision.

### 4.1 Adventure 1: Hello, ELXIE! (ELXIE starts each mission)

| ID | Sensors | ★ Finish | ★★ Another way | ★★★ Bonus | Attempt state |
| --- | --- | --- | --- | --- | --- |
| 1.1 | Joystick | Used forward, back, left, right and stop | Suggested: same, starting with a different direction | Playful spin | Set of directions used |
| 1.2 | Joystick | 5 rounds, each GO moved and each STOP stopped in time | Suggested: 5 rounds with reversing on GO | 3 rounds in a row, no miss | Round number, hits, current streak, reaction window (ms, open) |
| 1.3 | Bat Ears, motion sensor | Close to the back wall, stopped, no bump | Suggested: reverse in | Park twice | Parks completed, bump flag |
| 1.4 | Motion sensor, wheel distance | Set distance driven, then stopped | Suggested: a different target distance | Gentle stop (deceleration below a limit, open) | Distance travelled, peak deceleration |

### 4.2 Adventure 2: Card Magic (challenge card starts each mission)

ELXIE stores the cards fed in for the current attempt as a list of up to 5 codes: `F` Forward, `L` Turn left, `R` Turn right, `S` Spin, `B` Beep, `H` Happy. Go runs the list, Oops removes the last card and Clear empties it. ELXIE tracks its own square and heading while the program runs.

| ID | Grid setup | ★ Finish | ★★ Another way | ★★★ Bonus | Attempt state |
| --- | --- | --- | --- | --- | --- |
| 2.1 | None | A program of at least 3 cards runs to the end | Suggested: a different 3-card program | A 5-card dance | Program, distinct programs run |
| 2.2 | None | A reordered program runs, Oops used at least once | Suggested: reorder twice | 2 different dances | Previous program, Oops count |
| 2.3 | Cake 3 ahead | Ends on the cake's square | Suggested: a route with a turn | Happy as the last card | Final square |
| 2.4 | Guess token | Secret program runs and the child pats to answer | Suggested: a second secret program | 2 different secret programs guessed | Secret program ID, pat answer |
| 2.5 | Star 2 ahead, 1 left | Ends on the star using at least 1 turn | A second, different route (named in the Guide) | Same as ★★ in the Guide (open) | Final square, routes used |
| 2.6 | Rock 1 ahead, target 2 ahead and 1 right | Ends on target, never entered the rock's square | Suggested: a different route | App bonus: a block edited in the app and run (section 7.1) | Squares visited, final square |

Two checks need a decision:
- **2.4:** the child's pat says whether the guess was right. ELXIE can only record that the pat happened, so the star should reward the pat and the prediction, not whether the guess was correct.
- **2.5:** the Guide names a second route as the ★★★ bonus, which overlaps with ★★.

**ELXIE must keep the last successful 2.6 program for each child,** because mission 3.3 opens by showing it as blocks.

### 4.3 Adventure 3: ELXIE Can See! (challenge card; the phone from 3.3)

| ID | Sensors | ★ Finish | ★★ Another way | ★★★ Bonus | Attempt state |
| --- | --- | --- | --- | --- | --- |
| 3.1 | Bat Ears | Saw something in range and stopped, 3 times | Suggested: stops at 2 distances | 2 different objects (see note) | Stop count |
| 3.2 | Bat Ears | Froze correctly in 5 of 6 rounds | Suggested: 6 of 6 | 2 games in a row | Round, correct count, games completed |
| 3.3 | Bat Ears, child's rule | Rule received and triggered at least once | Suggested: a different trigger distance | 2 different objects (see note) | Loaded rule ID, trigger count |
| 3.4 | Bat Ears, child's rule | A rule with an action other than stop triggers | Suggested: 2 different actions | 3 different actions | Set of actions triggered |
| 3.5 | Bat Ears, guard rule | Guard mode triggers 3 times | Suggested: a different guard rule | Guarded for 1 minute | Guard start time, trigger count |

**Note:** Bat Ears measure distance, not what the object is. "2 different objects" can only be checked indirectly, for example by distance profiles or by asking the child to confirm with a pat. This needs a product decision.

### 4.4 Adventure 4: Road Builders (challenge card, place ELXIE, pat to start)

| ID | Sensors | ★ Finish | ★★ Another way | ★★★ Bonus | Attempt state |
| --- | --- | --- | --- | --- | --- |
| 4.1 | 7 line sensors | Followed the line for the set time (open), showed "I'm lost" when lifted | Suggested: follow it in the other direction | Restarted from 2 spots | Time on line, lost events |
| 4.2 | Line sensors, gyro | One full lap (360° while following) | Suggested: a lap the other way | 3 laps | Accumulated heading |
| 4.3 | Line sensors, finish pad | Reached the finish pad on a taped road | Suggested: a second road | A longer road (length measured, open) | Distance followed |
| 4.4 | Line sensors | Got lost once, then reached the finish after a fix | Suggested: fixed a different fault | Fixed 2 ways | Lost-then-finished sequence |
| 4.5 | Line sensors, gyro, speed card | Left the circle at one speed, then a lap at a lower one | Suggested: tried all 3 speeds | Fastest speed that still works | Speed per attempt, result per speed |
| 4.6 | Same | Failed on the small circle at a speed that worked on the big one, then a slower lap | Suggested: 2 speeds tried | Completed at 2 speeds | Speeds that worked on 4.5, result per speed |
| 4.7 | Line sensors, finish pad | Start to finish on the child's own road | Suggested: a second design | A road with 3 curves (curves counted from the gyro) | Curves detected, distance |

Missions 4.3–4.7 can span several days, so attempt state stays in RAM only for the current attempt. The best result for each speed in 4.5 must persist, because 4.6 compares against it.

## 5. Storage on ELXIE

Everything that has to survive a power cycle is written to flash. All sizes are estimates for planning.

| Store | Contents | Size |
| --- | --- | --- |
| `profiles` | 2 slots: `{ slot, cardId, registered }` | < 100 B |
| `active` | `lastActiveCardId`, written only when it changes | < 50 B |
| `progress[slot]` | 22 missions × 3 flags, as a 66-bit mask; milestone bits; catalogue version | 16 B per child |
| `memory[slot]` | Last successful 2.6 program; 4.5 best result per speed; Licence time | < 64 B per child |
| `event_log` | Ring buffer of events (section 6), with `epoch`, `nextSeq`, `ackedSeq` | 512 × ~40 B ≈ 20 KB |
| `rules[slot]` | The child's current rule for 3.3–3.5 | < 64 B per child |
| `programs` | Blocks slots 1–7 (slot 0 is "run now"), up to 4 KB each, as in the Blocks spec | ≤ 28 KB |

**How it behaves:**
- **Event log:** if it fills before the phone acknowledges, ELXIE overwrites the oldest *acknowledged* events first. Unacknowledged events are only dropped as a last resort, and that loss is reported as `logOverflow` in `robot_status` *(proposed)*. The `progress` mask is never lost, so stars survive either way.
- **Factory reset:** this starts a new `epoch`, which makes earlier sequence numbers distinct from new ones.
- **Unlocks:** an adventure is unlocked when its previous checkride has any star. ELXIE computes this from `progress`, so no separate unlock flag needs storing.

## 6. The progress event

ELXIE writes one event for each new fact. Field names follow Phase 3 of the development plan.

```json
{
  "epoch": 3,
  "seq": 418,
  "cardId": "10100101",
  "missionId": "2.6",
  "kind": "bonus",
  "milestone": null,
  "robotTime": 1797465600000,
  "uptimeMs": 5123000,
  "bootCount": 41,
  "catalogVersion": 1
}
```

| Field | Rule |
| --- | --- |
| `epoch`, `seq` | Unique per robot. `seq` increases by 1 and never repeats inside an epoch. Together with `robotId` they form the deduplication key. |
| `cardId` | The child active when the event happened, or `null` if no card is registered. Events are credited by this field, never by the child selected in the app. |
| `kind` | `complete`, `another`, `bonus` or `milestone`. Write an event only the first time a flag is set. Replays that earn nothing new are not logged. |
| `milestone` | Set only when `kind` is `milestone`, using the values in section 3. |
| `robotTime` | Wall-clock time from `time_set`, or `null` if ELXIE's clock has not been set since boot. |
| `uptimeMs`, `bootCount` | Order events when `robotTime` is `null`. |
| `catalogVersion` | *Proposed.* The catalogue version that scored the event. |

The page ELXIE sends:

```json
{ "v": 1, "type": "progress_events", "id": "pe-27",
  "payload": { "epoch": 3, "events": [ /* ≤ 20 events */ ], "hasMore": true, "highSeq": 431 } }
```

## 7. The activities that use the app

There are four of these. In each one, the app only edits content and sends it; ELXIE runs it and checks it. Stars still arrive only as `progress_events`.

The Send button is enabled only when all of these hold:
- ELXIE is connected and the handshake is done.
- The battery is above 10 %.
- The active card matches the child on screen.
- The adventure is unlocked in the robot's snapshot.

### 7.1 2.6 bonus: your cards become blocks

| Step | Data | Direction |
| --- | --- | --- |
| Load the child's program | `card_program_request { cardId, missionId: "2.6" }` → `card_program { cards: ["R","F","L","F","F"] }` | ELXIE → app |
| Edit one block | Draft `{ kind: "card_program", missionId: "2.6", cards: [...] }` in IndexedDB | Phone only |
| Send | `program_upload { missionId: "2.6", cards: [...] }`, at most 5 codes from `F L R S B H` | App → ELXIE |
| Confirm | `program_loaded { accepted, reason? }` | ELXIE → app |
| Run and check | ELXIE runs on the grid and checks the 2.6 rules | ELXIE |
| Star | `progress_events` with `kind: "bonus"` for 2.6 | ELXIE → app |

The ★★★ condition is that the program differs from the card program by at least one block and still reaches the target without entering the rock's square. ELXIE checks both.

### 7.2 Rule mode: 3.3, 3.4 and 3.5

A rule has one trigger and one action. The app shows the child's 2.6 program as blocks before the first rule (3.3 opening), using the program ELXIE stored in `memory[slot]`.

```ts
type Rule = {
  ruleId: string;                     // created by the app, for matching triggers
  missionId: "3.3" | "3.4" | "3.5";
  if: { sensor: "obstacle"; withinCm: number };    // 2–400, default 10 (open)
  then: { action: "stop" | "beep" | "face" | "spin"; face?: string };
  guard?: { enabled: true };          // 3.5 only
};
```

| Step | Message | Notes |
| --- | --- | --- |
| Send | `rule_upload { rule }` | ELXIE validates the sensor, range, action and mission. Invalid rules are rejected with `INVALID_VALUE`. |
| Confirm | `rule_loaded { ruleId, accepted, reason? }` | ELXIE stores the rule in `rules[slot]`. |
| Each trigger | `rule_triggered { ruleId, distanceCm, action, at }` | Drives the app's live reaction panel only. It is not progress. |
| Stars | `progress_events` | 3.3: first trigger. 3.4: distinct non-stop actions (★ at 1, ★★★ at 3). 3.5: 3 triggers in guard mode; ★★★ when guard mode has run for 60 s. |

ELXIE's own safety stop always overrides a rule. A rule whose action is `spin` cannot make ELXIE drive into an obstacle.

**Alternative to decide:** the Blocks specification already has an event block for exactly this trigger, "when obstacle closer than N cm" (`OBSTACLE`, event 2). Compiling each rule to that bytecode would reuse the existing validator, upload and safety layers instead of adding `rule_upload`. The app would still show the simpler rule builder.

## 8. Storage on the phone

The phone keeps data in IndexedDB so it works without internet and survives a reload.

| Store | Key | Contents | Cleared |
| --- | --- | --- | --- |
| `elxie_outbox` | `robotId, epoch, seq` | Events received from ELXIE and not yet accepted by the server | After the server confirms the upload |
| `progress_cache` | `childId` | Mission flags, milestones, totals, `syncedAt`, `source` | Replaced on every successful fetch |
| `robot_status` | `robotId` | Last `robot_status`, `lastSeenAt` | Overwritten |
| `drafts` | `childId, missionId` | Card programs and rules being edited | When the parent removes the child |
| `sync_state` | `robotId` | `epoch`, `highSeqAcked`, `lastSyncAt` | On robot forget or reset |

The order of writes matters:
1. The app writes a page of events to `elxie_outbox`.
2. Only after that write completes does it send `progress_events_ack { epoch, upToSeq }` to ELXIE.
3. Only after the server accepts the events are they removed from the outbox.

If the phone loses power at any point, the worst case is that ELXIE sends the same events again, and deduplication absorbs them. This follows the development plan.

The `source` field drives the freshness label:

| `source` | Meaning | Label |
| --- | --- | --- |
| `live` | Event just received over BLE | Celebrate |
| `server` | Fetched from the server | Synced |
| `outbox` | Received from ELXIE, not yet uploaded | Clock icon, waiting to sync |
| `cache` | Stored copy, ELXIE and server unavailable | Last known, with the date |

## 9. Storage on the server

These are the MongoDB collections from the development plan, with the fields the missions need. Every route checks the Clerk session and ownership. Test mode writes to `<DB_NAME>_sandbox`.

```js
// children
{ childId, parentId, name, cardId, robotId, robotRegistration: "pending" | "confirmed",
  createdAt, archivedAt }
// unique (parentId, cardId) and (robotId, cardId) where archivedAt is null

// robots
{ robotId, ownerId, name, firmware, catalogVersion, pairedAt, lastSeenAt,
  syncEpoch, syncHighSeq, lastSyncAt, lastStatus }

// progress_events: append only
{ robotId, epoch, seq, cardId, childId, missionId, kind, milestone,
  robotTime, approximateTime, uptimeMs, bootCount, catalogVersion, receivedAt }
// unique (robotId, epoch, seq)

// mission_progress: the mirror, one document per child and mission
{ robotId, cardId, childId, missionId, complete: true, another: false, bonus: true,
  firstCompleteAt, updatedAt, lastEvent: { epoch, seq } }
// unique (robotId, cardId, missionId)

// milestones
{ robotId, cardId, childId, milestone, reachedAt, lastEvent: { epoch, seq } }
// unique (robotId, cardId, milestone)

// programs: optional backup of drafts and sent content
{ childId, missionId, kind: "card_program" | "rule" | "blocks", content, sentAt, updatedAt }
```

**Merge rule** (`lib/progress/merge.ts` in the plan):

```ts
// Called for each new event inserted into progress_events.
update mission_progress where (robotId, cardId, missionId)
  set flag(kind) = true    // only sets true flags, never sets false
  set firstCompleteAt = min(existing, event time) when kind is "complete"
```

The merge is applied only for events that were newly inserted. A duplicate key error means the event was already merged. The result is the same whatever order the events arrive in.

**Derived values** are computed on read, never stored:

| Value | Rule |
| --- | --- |
| Stars for a mission | Count of true flags (0–3) |
| Total stars | Sum over 22 missions (0–66) |
| Adventure n unlocked | Previous checkride (1.4, 2.6 or 3.5) has `complete` |
| Licence | The `licence` milestone exists |
| Current mission | First mission in map order without `complete` in an unlocked adventure |

If a robot snapshot disagrees with the mirror, show the snapshot and record the difference for the parent's Needs attention list. Never overwrite the robot.

## 10. Synchronisation sequence

```mermaid
sequenceDiagram
  participant R as ELXIE
  participant A as App
  participant S as Server
  A->>R: hello / protocol check
  A->>R: time_set { epochMs }
  A->>R: profile_list_request
  R-->>A: profile_list { profiles, activeCardId, activeCardSource }
  A->>R: progress_sync_request { epoch, sinceSeq }
  loop until hasMore is false
    R-->>A: progress_events { epoch, events, hasMore, highSeq }
    A->>A: write page to elxie_outbox
    A->>R: progress_events_ack { epoch, upToSeq }
  end
  A->>S: POST /api/sync/events (from outbox)
  S-->>A: accepted keys
  A->>R: progress_snapshot_request { cardId }
  R-->>A: progress_snapshot { cardId, missions }
  A->>S: POST /api/sync/snapshot
```

| Situation | Behaviour |
| --- | --- |
| Phone offline | Events stay in `elxie_outbox`. Retry at 5 s, 30 s and 2 min, then when the phone comes online and on app start. |
| Same page delivered twice | The unique key rejects the duplicates. The totals do not change. |
| ELXIE factory reset (new `epoch`) | Keep the old mirror. Offer the parent `progress_restore`, which writes the mirror's flags back to ELXIE after confirmation. |
| Unregistered card | Store events with `childId: null` and show them as unlinked progress for the parent to assign. |
| Clock not set | Store `approximateTime: true` and order by `bootCount` and `uptimeMs`. |
| Live event for the active child | Celebrate on screen. The star still comes from the event, not the app. |

## 11. What exists today

| Area | Today | Needed |
| --- | --- | --- |
| Catalogue | `data/adventures.ts`: preview text, `challenge` flag | Fields in sections 3 and 4, a `version` |
| Children | `families` collection: `{ children: [{ childId, name, card: "A" \| "B", robotRegistration }], robotId }` | `children` and `robots` collections keyed by opaque `cardId` |
| Progress | `user_level_progress` per Clerk user, game and level (legacy games); `localStorage` keys `robotoy_progress_*` and `robotoy_trust_v1` | Per-child `progress_events` and `mission_progress`; remove the trust and local progress code once unused |
| Protocol | Legacy `game_result` and `results_sync` (contract sections 20–21) | Phase 3 sync messages, Phase 5 program and rule messages |
| Firmware | Blocks VM with slots and upload | Profiles, progress mask, event log, mission checks, card and rule handling |

Keep the legacy games' data path separate until they are retired. Never copy legacy stars into mission progress.

## 12. Decisions still open

1. A checkable definition of ★★ "another way" for each mission, and how to check "2 different objects" (3.1, 3.3) without object recognition.
2. Thresholds marked *open*: the 1.2 reaction window, the 1.4 gentle-stop limit, the 4.1 follow time, the 4.3 road length, the 3.3 default distance.
3. Whether 2.5's ★★ and ★★★ are separate goals.
4. Grid square size (20 or 25 cm) for the Card Magic setups.
5. `rule_upload` as its own message, or rules compiled to Blocks bytecode.
6. Event log size and the overflow policy, once flash space is known.
7. Whether `catalogVersion` is added to `device_info` and events.
8. The real card ID format (the placeholders are `10100101` and `01011010`).
