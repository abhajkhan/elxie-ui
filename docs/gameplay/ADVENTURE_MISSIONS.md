# Adventure missions

The [map](../../app/adventure/page.tsx), [Playground](../../app/playground/page.tsx) and [Journal](../../app/journal/page.tsx) share [one catalogue](../../data/adventures.ts). All 22 previews are accessible. Each preview describes a task, materials, hints, star goals and a learning takeaway. The map shows milestone labels and the Journal shows empty stamps. Opening a preview awards no progress.

Use `/playground/1` for a chapter or `/playground/1.1` for a mission. Preserve the dotted IDs as strings. Bold rows mark final challenges. Activities below describe the intended experience, including planned app interactions.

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
| 2.6 | **Dodge the Rock** | Cards + ELXIE | Plan a route around the rock. Then see your cards as blocks in the app, change one block and send it. |

## 3 · ELXIE Can See!

Senses and rules · **Milestone — Open the sealed envelope**

| ID | Mission | Where | Activity |
| --- | --- | --- | --- |
| 3.1 | Peekaboo! | On ELXIE | ELXIE rolls slowly. Put your hand in front of its Bat Ears and see what happens. |
| 3.2 | Freeze! | On ELXIE | Your hand in front of Bat Ears is a red light: ELXIE freezes. Hand away: ELXIE moves. 6 rounds. |
| 3.3 | Teach ELXIE to Stop | App + ELXIE | Build a rule: if something is in front, then stop. Send it to ELXIE and try it. |
| 3.4 | Silly Rules | App + ELXIE | Change what ELXIE does: beep, a face or a spin. Compare it with stop. |
| 3.5 | **Treasure Guard** | App + ELXIE | Put a toy near ELXIE. Make a rule so ELXIE reacts when something comes near. |

## 4 · Road Builders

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

## Planned progression

The [development plan](../planning/COMPANION_APP_DEVELOPMENT_PLAN.md) describes the following behavior for phases 3–5 and 7.

- **Stars** — The robot reports completion, another approach and the bonus separately. Merge each flag with logical OR so duplicate events cannot double-count. Three stars across 22 missions give a maximum of 66 per child.
- **Chapter gates** — A first star on 1.4, 2.6 or 3.5 opens the next chapter. Prefer the robot snapshot if the app disagrees. The Licence follows 4.7.
- **App activities** — The 2.6 bonus bridges cards and blocks. Missions 3.3–3.5 introduce a rule builder. The existing preview routes describe these activities.
- **Open decision** — Phase 7 targets full Blocks access after the Licence. The plan also records Adventure 3 as an alternative. Programs currently links directly to the editor.

The [legacy results contract](../firmware/Communication_JSON_Contract.md) describes game results in sections 20–21. Keep that flow separate from the proposed mission events until the app and firmware agree on the new protocol.

## Updating the catalogue

Edit the mission data first, then update this table and [catalogue tests](../../data/adventures.test.ts). Check each changed stop from the map, chapter list and Journal, including the return link to Adventure.
