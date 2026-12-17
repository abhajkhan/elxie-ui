# Game data and sync decisions

**Review date** 17 December 2026 · **Status** Open for product review

This checklist accompanies [Game data and synchronisation](GAME_DATA_AND_SYNC.md), the [companion app development plan](../planning/COMPANION_APP_DEVELOPMENT_PLAN.md) and the [mission catalogue](../../data/adventures.ts). It covers the eight open items in section 12 of the proposal and questions raised by the mission and sync rules. All recommendations below are pending approval.

## Ten decisions to make first

Start with **8** and **10**. The card limit determines whether children can earn every star in 2.6. The history choice determines what ELXIE needs to record from the first day of play.

Record the agreed answer in the last column. A dash means the decision is still open.

| # | Question | Recommendation | Decision |
| --- | --- | --- | --- |
| 1 | Keep three stars per mission? | Keep Finish, Another Way and Bonus as separate achievements. | — |
| 2 | When can children earn additional stars? | Require completion before or during the same attempt. Allow multiple stars in one run and keep earned stars permanently. Decide which earlier attempts count toward repeat goals. | — |
| 3 | What opens the next adventure? | Require completion of the previous checkride. Use the first instruction card after 1.4 to introduce Card Magic. | — |
| 4 | Which second-star conditions should ELXIE check? | Review the 22 candidates below and resolve the measurement gaps before approval. | — |
| 5 | Can a child confirm something ELXIE cannot sense? | Accept a pat for participation in 2.4 and for changing objects in 3.1 and 3.3. | — |
| 6 | What earns the 2.5 bonus? | Reward a shortest valid route. Keep a second distinct route for Another Way. | — |
| 7 | How large should each grid square be? | Test 20 cm first. Use 25 cm if the robot needs more clearance. | — |
| 8 | Can 2.6 exceed five cards? | Allow a longer program or revise the layout. Verify two distinct safe routes before approving either choice. | — |
| 9 | When does full block coding open? | After the Licence in 4.7. Keep the guided 2.6 bonus and 3.3–3.5 rule builder available earlier. | — |
| 10 | What should parents see beyond achievements? | Choose the parent reports before finalising the event format. Keep achievement-only records if no practice reports are needed. | — |

## Gameplay choices that affect scoring

### Unlocks and milestones

[Section 5](GAME_DATA_AND_SYNC.md#5-storage-on-elxie) and Phase 4 of the development plan allow any checkride star to unlock the next adventure. [Section 9](GAME_DATA_AND_SYNC.md#9-storage-on-the-server) requires the completion flag. These rules agree only if additional stars always require completion.

[Section 3](GAME_DATA_AND_SYNC.md#3-the-mission-catalogue-static-content) ties Adventure 2 to the first instruction card after 1.4. Decide whether the map opens immediately after 1.4 or waits for that card. The recommendation above opens the map immediately. ELXIE remains authoritative for unlocks.

The development plan also lists full coding after Adventure 3 as an alternative to the Licence gate. This choice concerns the full editor only.

### Card Magic and object detection

- **2.4 — Guessing.** A pat proves the child responded. If accuracy matters, decide how the child will submit a prediction before the program runs or whether to accept a self-reported result.
- **2.5 — Two routes.** The guide assigns the second route to the bonus, overlapping with Another Way. Under the proposed replacement, a child could earn Finish and Bonus on the first try, then earn Another Way later. Confirm that this order is acceptable.
- **2.6 — Five-card limit.** The target is two squares ahead and one right, with a rock directly ahead. Reaching it requires at least three forward moves. Going right first and turning back toward the target uses the remaining two cards. The only safe five-card route is `R F L F F`. That leaves no different successful program for either Another Way or the edited-block bonus. Test alternatives against the actual grid before fixing the limit.
- **3.1 and 3.3 — Different objects.** Bat Ears measure distance. A confirmation pat preserves the object-changing activity. If automatic verification is essential, change the goal to two distances and check for overlap with the second star.

## Second-star review for all 22 missions

These candidates come from [section 4](GAME_DATA_AND_SYNC.md#4-what-elxie-measures-for-each-mission). The last column identifies what still needs definition or testing.

| Mission | Candidate for Another Way | Review point |
| --- | --- | --- |
| 1.1 | Start with a different direction | Remember the first successful starting direction. |
| 1.2 | Reverse on GO for five rounds | Define the response window and how missed rounds count. |
| 1.3 | Reverse into the parking spot | Verify that the sensors can detect a successful reverse park. |
| 1.4 | Stop at a different target distance | Choose target distances and tolerances. |
| 2.1 | Run a different three-card program | Define which previous program to compare against. |
| 2.2 | Reorder twice | Distinguish two edits from the bonus of running two different dances. |
| 2.3 | Reach the cake using a turn | Check whether a turn after arrival counts. A different path may need more cards. |
| 2.4 | Try a second secret program | Separate this from the two-program bonus. |
| 2.5 | Reach the star by a second route | Decide whether only the travelled path counts as different. |
| 2.6 | Avoid the rock by a different route | Resolve decision 8 first. |
| 3.1 | Stop at two distances | Define how far apart the distances must be. |
| 3.2 | Freeze correctly in all six rounds | Confirm that greater accuracy qualifies as Another Way. |
| 3.3 | Use a different trigger distance | Decide whether the new rule must trigger successfully. |
| 3.4 | Trigger two different non-stop actions | Confirm that three distinct actions earn the bonus. |
| 3.5 | Use a different guard rule | Define which rule changes qualify. |
| 4.1 | Follow the line in the opposite direction | Verify how ELXIE can identify the direction on the same road. |
| 4.2 | Complete a lap the other way | Check that the gyro distinguishes lap directions. |
| 4.3 | Finish a second road | Define how to recognise a changed road. |
| 4.4 | Fix a different fault | Decide how to identify the fault and distinguish the two-fix bonus. |
| 4.5 | Try all three speeds | Decide whether failed attempts count as trials. |
| 4.6 | Try two speeds | The finish condition already involves two speeds. Choose a distinct goal. |
| 4.7 | Finish a second road design | Define how to recognise a new design or allow confirmation. |

For any goal spanning attempts, decide whether earlier runs count after a restart or a profile switch. ELXIE will need to retain the relevant evidence per child. Earned star flags alone cannot identify a previous route, program or starting direction.

## Physical settings to validate

A 4 × 4 grid measures **80 × 80 cm** with 20 cm squares or **100 × 100 cm** with 25 cm squares. Check turning clearance and repeatability on the intended surface before choosing the printed size.

| Mission | Product choice | Measurement to test |
| --- | --- | --- |
| 1.2 | How forgiving should STOP be? | Reaction window in milliseconds |
| 1.3 | How close counts as parked? | Distance from the wall without a bump |
| 1.4 | What counts as an accurate, gentle stop? | Target distance, stopping tolerance and peak deceleration |
| 3.3 | How close should an obstacle be by default? | Start by testing the proposed 10 cm |
| 4.1 | How long should the child follow the line? | Minimum continuous time on the line |
| 4.3 | What qualifies as a longer road? | Absolute length or increase over the previous road |
| 4.7 | What counts as one curve? | Heading change and separation between curves |

## Progress, history and recovery

[Section 6](GAME_DATA_AND_SYNC.md#6-the-progress-event) records a new achievement once. If a child replays a completed mission 20 times without earning another star, the parent sees no additional events. Play counts and favourites require repeat records. Time spent requires duration data. Improvement reports require comparable results across attempts. Choose which reports matter and how long to retain the underlying records before expanding the event log.

| Topic | Proposed behaviour | Decision to confirm |
| --- | --- | --- |
| Unlinked play | Keep events without a linked child visible to the parent. | Allow parent assignment only when the child can be identified. Decide what happens to anonymous play. |
| Factory reset | Keep the old server copy and offer a parent-confirmed restore after reset. | Confirm what can be restored, including milestones and any saved mission evidence. |
| Offline play | ELXIE keeps events until the phone saves them. The phone retries uploads. | Confirm offline play and how parents should see missing history after overflow. |
| Shared robot | Two registered child profiles per robot. | Confirm whether two is the product limit. |
| Drafts and programs | Phone drafts, optional server backup, executable copies on ELXIE. | Choose whether backup covers saved programs, rules and unfinished drafts. |
| Interrupted play | Current attempts live in RAM. The successful 2.6 program and 4.5 speed results persist. | Choose which multi-day activities resume after power-off, especially 4.3–4.7. |

## Decisions for firmware and hardware review

These can wait for technical evidence. Proposed protocol changes require firmware agreement.

| Item | Next step |
| --- | --- |
| Rule delivery | Compare a dedicated `rule_upload` message with Blocks bytecode. Prefer reuse if it supports guard mode, safety checks, mission scoring and trigger reporting. |
| Event capacity and overflow | Check the 512-event estimate against flash capacity and decision 10. Preserve earned progress, discard acknowledged history first and report any loss. |
| Catalogue version | Confirm whether firmware can include `catalogVersion` in both `device_info` and progress events. |
| Card IDs | Obtain real reader examples. Keep IDs as opaque strings and leave placeholders out of production assumptions. |
| Sensor settings | Test the physical settings above on ELXIE before fixing scoring thresholds. |
