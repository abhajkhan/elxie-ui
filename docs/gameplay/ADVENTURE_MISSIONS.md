# Adventure missions

The [map](../../app/adventure/page.tsx), [Playground](../../app/playground/page.tsx) and [Journal](../../app/journal/page.tsx) share [one catalogue](../../data/adventures.ts). All 22 previews are accessible. Each preview describes a task, materials, hints, star goals and a learning takeaway. The map shows milestone labels and the Journal shows empty stamps. Opening a preview awards no progress.

Use `/adventure/1` for a chapter or `/adventure/1.1` for a mission. Preserve the dotted IDs as strings. Bold rows mark final challenges. Activities below describe the intended experience, including planned app interactions.

## Milestone 1 acceptance

The [product baseline](../core-docs/ELXIE_CORE.md) §5 and [architecture](../core-docs/ARCHITECTURE.md) §7 define the following ten physical missions. The preview copy below is descriptive. Use this table for acceptance and the [data plan](GAME_DATA_AND_SYNC.md) for what reaches the phone. ELXIE evaluates every attempt. Neither a preview nor a sensor sample on the phone awards a star.

| ID | ELXIE checks for completion | Third-star goal | Evidence ELXIE needs locally |
| --- | --- | --- | --- |
| 1.1 | Forward, backward, left, right and stop via the remote | Playful spin | Directions, stop and spin detection |
| 1.2 | Five rounds responding to GO and STOP | Three consecutive rounds without a miss | Signal, response and consecutive successes |
| 1.3 | Stop near the garage back wall without bumping | Park twice | Valid distance, stopped state, bump and park count |
| 1.4 | Travel the set distance and stop | Gentle deceleration | Travel estimate, stop and deceleration |
| 2.1 | Execute at least three instructions | Five-card dance | Executed sequence and length |
| 2.2 | Execute a reordered program and use Oops | Two different dances | Sequence comparison and Oops use |
| 2.3 | End on the cake square three ahead | Happy at the end | Estimated endpoint and last action |
| 2.4 | Run a secret program and receive the child's head-touch confirmation | Two secret programs | Secret program identity and confirmation. ELXIE cannot observe the child's prediction directly. |
| 2.5 | End two squares ahead and one left using at least one turn | Second route | Estimated path, turn and route comparison |
| 2.6 | Reach one ahead and one right without entering the rock square one ahead. Second star for a fifth physical celebration card executed after arrival | Separate bonus under review (D3B) | Estimated path, ordered physical cards and execution outcome. |

The second star rewards another way. Exact checks and replay evidence are [open for review](GAME_DATA_AND_SYNC_DECISIONS.md). Never reward speed or fewer cards. Measurements stay on ELXIE unless an approved screen needs additional detail. Thresholds require physical calibration.

**Adventure 1** is robot-led with physical confirmation and remote driving. No phone or challenge card is required. The exact replay controls are open. **Adventure 2** uses challenge cards and up to five physical instructions on a 4 × 4 mat where applicable. The child inserts physical cards one by one into ELXIE, then uses Go on the robot to execute them. No phone selection is involved. Forward advances one square. Left and Right turn in place by a quarter turn. Spin, Beep and Happy complete the vocabulary. Go runs, Oops removes the last instruction and Clear empties the sequence. Position is estimated. Test 20 cm and 25 cm squares on hardware before choosing a size.

## 1 · Hello, ELXIE!

Driving and control · **Milestone — Feed Me!**

| ID | Mission | Where | Activity |
| --- | --- | --- | --- |
| 1.1 | Zoom Zoom | On ELXIE | Drive ELXIE forward, back, left and right. Let go of the joystick to stop. |
| 1.2 | Go & Stop | On ELXIE | ELXIE shows GO or STOP. Drive on GO, and stop in time on STOP. 5 rounds. |
| 1.3 | Park in the Garage | On ELXIE | Drive ELXIE into a garage, like a shoebox, without bumping the back. |
| 1.4 | **Special Delivery** | On ELXIE | Carry a light paper cup slowly to the target. Watch what the cup does when ELXIE stops. |

## 2 · Card Magic

Instructions and order · **Milestone — Your cards become blocks**

| ID | Mission | Where | Activity |
| --- | --- | --- | --- |
| 2.1 | Dance Party | Cards + ELXIE | Pick three cards, like spin, beep and happy. Feed them in, then press Go. |
| 2.2 | Mix It Up | Cards + ELXIE | Change the order of your dance and watch what changes. If a card is wrong, fix it with Oops. |
| 2.3 | Find the Cake | Cards + ELXIE | Count the crossings on the mat, then use cards to reach the cake. |
| 2.4 | Guess Where! | Cards + ELXIE | Put your token where you think ELXIE will stop. Then press Go. Pat ELXIE's head if your guess was right. |
| 2.5 | Catch the Star | Cards + ELXIE | Add a turn to reach the star. |
| 2.6 | **Dodge the Rock** | Cards + ELXIE | Insert Right, Forward, Left, Forward. For a celebration, insert Beep, Happy or Spin as card five. Then use Go on ELXIE. |

## 3 · ELXIE Can See! (later, locked preview)

Senses and rules · **Milestone — Open the sealed envelope**

| ID | Mission | Where | Activity |
| --- | --- | --- | --- |
| 3.1 | Peekaboo! | On ELXIE | ELXIE rolls slowly. Put your hand in front of its Bat Ears and see what happens. |
| 3.2 | Freeze! | On ELXIE | Your hand in front of Bat Ears is a red light: ELXIE freezes. Hand away: ELXIE moves. 6 rounds. |
| 3.3 | Teach ELXIE to Stop | App + ELXIE | Build a rule: if something is in front, then stop. Send it to ELXIE and try it. |
| 3.4 | Silly Rules | App + ELXIE | Change what ELXIE does: beep, a face or a spin. Compare it with stop. |
| 3.5 | **Treasure Guard** | App + ELXIE | Put a toy near ELXIE. Make a rule so ELXIE reacts when something comes near. |

## 4 · Road Builders (later, locked preview)

Tracks and speed · **Milestone — ELXIE Licence**

| ID | Mission | Where | Activity |
| --- | --- | --- | --- |
| 4.1 | Follow the Line | On ELXIE | Put ELXIE on the printed line and watch it follow. Lift it off: it shows it's lost. |
| 4.2 | Round and Round | On ELXIE | Watch ELXIE ride the printed circle all the way round. |
| 4.3 | Build a Road | On ELXIE | Build a curved road with black tape and the guide dots. ELXIE drives to the finish pad. |
| 4.4 | Road Repair | On ELXIE | This road has a curve that's too tight or a gap that's too big. ELXIE gets lost. Fix it! |
| 4.5 | Too Fast! | On ELXIE | Use speed cards to make ELXIE faster until it leaves the circle. Then find the fastest speed that still works. |
| 4.6 | Twisty Turn | On ELXIE | Try the small circle. Does your speed from the big circle still work? |
| 4.7 | **My Road Trip** | On ELXIE | Design your own road inside the limits and let ELXIE drive it from start to finish. |

## Progression and app access

- **After setup** — Free Ride is available from Home. Every mission in an unlocked adventure is playable and replayable. The next mission shown on Home is a suggestion.
- **One star completes a mission.** ELXIE retains the highest count up to three. A lower replay cannot reduce it. Use confirmed robot unlocks and rewards. Do not infer individual goals from a count.
- **1.4** — Completing Special Delivery earns Feed Me and opens Card Magic. The first instruction card does not impose another progression gate.
- **2.6** — Completing the physical checkride does not require the app bonus. Keep Adventure 3 locked in the Milestone 1 build. Show at most 10 playable missions and 30 available stars per child.
- **Later curriculum** — The full map has 22 missions and 66 possible stars. The 2.6 checkride leads to Adventure 3 when shipped. Missions 3.3–3.5 use the miniature rule builder. The 3.5 checkride leads to the envelope and Adventure 4. The Licence follows 4.7 and gates full block coding. Weekly timing remains deferred.

Use the firmware-owned [product contract](../../../elxie-firmware/contracts/product/COMPANION.md) for physical mission progress. Product BLE does not support legacy envelopes or old game result messages. The [implementation plan](../core-docs/IMPLEMENTATION_PLAN.md) requires the offline 1.1 integration gate before expanding to other missions.

## Updating the catalogue

Coordinate changes to mission IDs, gates or scoring with firmware and gameplay owners first. Keep versioned definitions, [preview data](../../data/adventures.ts), this guide and [catalogue tests](../../data/adventures.test.ts) aligned. Check each changed stop from the map, chapter list and Journal, including the return link to Adventure.
