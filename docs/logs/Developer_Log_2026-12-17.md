# ELXIE UI developer log · 17 December 2026

## Branch synchronization

- Rebased the login, Settings and layout fixes onto the synchronized UI branch. Kept both login session and progress store tests in the package script. The original commit remains on the local backup branch.
- The earlier Adventure redesign experiment was reverted. The current map presents mission previews.

## Documentation

- Moved the 16 December entry into this daily log folder and adjusted its links. Use `Developer_Log_YYYY-MM-DD.md` for each new day.
- Recovered the four deleted game specifications from Git into [the legacy archive](../archive/legacy-games/). Left the earlier mobile modernization audit out of the active set.
- Added the [documentation index](../README.md), [design system](../app-ui/UI_DESIGN_SYSTEM.md), [navigation guide](../app-ui/APP_NAVIGATION.md), [mission catalogue](../gameplay/ADVENTURE_MISSIONS.md) and [testing guide](../testing-and-release/TESTING_GUIDE.md).
- Separated historical deployment results from the current [release checklist](../testing-and-release/RELEASE_READINESS.md), retained open risks and added family, mission and Programs checks. Clarified the legacy scope of sections 20–21 in the [JSON contract](../firmware/Communication_JSON_Contract.md) without changing messages.

## Verification

- All 41 automated tests passed with Node’s test runner and tsx. Checked the documentation’s relative links, all 22 mission entries and four milestones.
- The four archived specifications match their original Git versions byte for byte. Only relative links changed in the previous daily log.
- No application or firmware code changed. Browser, deployment and hardware checks remain separate release tasks.

## Developer controls

- Added a development-only launcher to the signed-in app shell after Home mounts. Added manual trigger buttons, automatic Home previews, a one-use app-opening simulation and a reset. Each trigger has a temporary confirmation while greeting artwork is pending. Existing animations and robot behavior are unchanged.
- Added tests for eligible routes, repeated previews, one-use simulation and reset to the project test script.
- Documented launcher access, manual and automatic checks, future animation integration and production exclusion in the navigation, testing and release guides.
- Split the [shell integration](../../components/DeveloperSlots.tsx) from the development-only panel. Verified the greeting panel strings are absent from production client JavaScript after rebuilding.
- All 44 tests, typecheck, lint and production build passed. An isolated 320px Chromium check used simulated navigation to verify first Home access, cross-tab availability within the app, both trigger sources, one-use opening, reset and driving exclusion. Live Clerk sign-in and hardware were outside this check.
- Removed all greeting preview buttons, switches, counters, confirmations, related state and tests. Kept the empty development dialog, route checks and floating launcher. Updated the navigation, testing, release and UI notes.

## Login greeting

- Added a greeting for newly accepted signups and sign-ins using the Home avatar and a transparent SVG traced from the supplied hand. Added a centered jump, wrist wave, thought bubble, skip action and reduced-motion view. The DEV panel stays empty.
- Documented the flow and manual checks in the navigation and testing guides. Added regression coverage for fresh versus resumed login actions. All 43 tests, typecheck, lint and production build passed.
- Isolated Chromium checks with simulated Clerk sessions covered signup, returning login, tap dismissal, navigation, refresh, offscreen start, centered landing, wave poses and reduced-motion auto-dismissal. Live Clerk authentication was not exercised.
- Added Play greeting and Play at ½ speed to DEV. Both use the login greeting component, preserve the active session and return to the panel after dismissal. Updated the testing guide, navigation and UI notes.
- Verified normal, half-speed and repeated playback plus skip-to-panel behavior in isolated 320px Chromium with simulated navigation. All 43 tests, lint, typecheck and production build passed. The production client bundle excludes the preview buttons.
- Mirrored the greeting wave to the viewer’s left and moved the sparkles to the right in both login and DEV previews.
- Flipped the glove at the left wrist and adjusted the wave angles so the thumb points toward ELXIE.
- Deferred the Connect ELXIE dialog during login greetings. Preserved the pending request and rechecked connection state at dismissal. Updated navigation and regression checks.
- Typecheck, lint and 43 tests passed. An isolated render check covered all eight combinations of greeting visibility, connection and pending request. Browser and production build verification were not run for this fix.

## UI redesign workflow

- Added the [Git reference](../app-ui/UI_REDESIGN_WORKFLOW.md) and linked it from the documentation index and UI history. Recorded the reference commit `c5af778` and examples for selective restoration, recovery, worktrees and fork synchronization. No baseline tag or redesign branch was created in the project.
- Verified guide links and component paths. Tested selective restoration, cancellation, revert and worktree creation and removal in a temporary Git repository using the baseline Adventure, Home and Journal files.

## Home robot card

- Created the local tag `ui-v1.0` at `c5af778` and branched `ui-redesign` from `68cb6d3`. The intervening commit contained documentation only.
- Isolated the [Home robot card](../../components/home/RobotCard.tsx) and [styles](../../components/home/RobotCard.module.css). Retained the floating avatar, fullscreen view and Trust calculation. The top-right battery button opens the existing readings and connection status. The bottom heart opens Trust.
- Adjusted the greeting accents for narrow screens and documented the design. To restore only this card after committing, follow the [selective restore guide](../app-ui/UI_REDESIGN_WORKFLOW.md#4-restore-selectively) for `components/HomeDashboard.tsx`, `components/home/RobotCard.tsx` and `components/home/RobotCard.module.css`. The two new files are absent from the baseline. If other dashboard work follows, revert the focused card commit or select just the card edits.
- Verified the isolated card in Chromium at 320, 390 and 768px with simulated Bluetooth and Trust data. All three controls opened, idle animation was present, and zero and unavailable readings stayed distinct. All 43 tests, typecheck, lint and production build passed. Live robot behavior was not tested.

## Home profile controls

- Scoped the new badge, typography and orange controls to the Home explorer row in [FamilySetup.module.css](../../components/FamilySetup.module.css). The profile picker, Journal, shared button behavior and robot card are unchanged by this edit.
- Verified 320, 390 and 768px layouts in isolated Chromium with both animal profiles, a 14-character name, simulated profile switching, the short-press hint and the full keyboard hold. All 43 tests, typecheck, lint and production build passed.

## Home adventure card

- Started from clean `ui-redesign` commit `8922f23`. Replaced the Home chapter preview and browse button with [HomeAdventure](../../components/home/HomeAdventure.tsx), a [local stylesheet](../../components/home/HomeAdventure.module.css) and [archway artwork](../../public/brand/home-adventure.webp) based on the dashboard reference. Left the shared Playground chapter cards, robot and profile controls unchanged.
- Verified both link destinations and catalogue labels with an isolated server render. All 43 tests, lint and typecheck passed. Browser layout and production build checks were not approved and remain unverified.

## Home play cards

- Started from clean `ui-redesign` commit `4c9450b`. Moved the bottom Home actions into [PlayCards](../../components/home/PlayCards.tsx) with [scoped styles](../../components/home/PlayCards.module.css) and a [transparent WebP](../../public/brand/home-play.webp) adapted from the supplied dashboard. Kept the avatar, header, chapter preview and navigation unchanged.

## Home play cards restored

- Started from clean `ui-redesign` commit `bacd9fe`, with local pointer `before-playcards-restore`. Followed the selective restore in the [UI redesign workflow](../app-ui/UI_REDESIGN_WORKFLOW.md). Restored only `components/HomeDashboard.tsx` from `4c9450b`, the commit before the play cards redesign, instead of `ui-v1.0`, which also predates the robot and adventure cards.
- Kept [PlayCards](../../components/home/PlayCards.tsx), its styles and `public/brand/home-play.webp` unused so the redesign can return by restoring the same file from `2a747b2`. The original tiles reuse the `.elxie-activity` styles in `app/core-screens.css`.
- All 43 tests, typecheck, lint and the production build passed. Browser layout at narrow and wide widths and the offline Free ride connection prompt remain unverified.

## Play tile art and raised profile picker

- Started from `ui-redesign` commit `d9c7b6e`. Added four vector props in `public/brand/play/` and a scoped [PlayTiles](../../components/home/PlayTiles.module.css) layer that dims each prop and the existing ELXIE mascot to 16% opacity behind the original tiles. The shared `.elxie-activity` styles are unchanged.
- The profile picker screen in [FamilySetup](../../components/FamilySetup.tsx) aligns to the top with a tighter gap. Other setup steps stay vertically centred.
- All 43 tests, typecheck, lint and the production build passed. Checked the tile composition in a headless Chromium render of a standalone mock-up. The real Home and profile picker remain unverified in a browser.

## Flat candy Home cards

- Started from `ui-redesign` commit `d9c7b6e` plus the uncommitted tile art and profile picker changes. Restyled [HomeAdventure](../../components/home/HomeAdventure.tsx) and the Choose your play tiles in one flat style: solid fills, 1.5rem corners, a 5px ledge that drops to 2px on tap, white stickers with vector props and ELXIE. Added `public/brand/play/trail.svg`. The tiles now use [PlayTiles](../../components/home/PlayTiles.module.css) classes instead of the shared `.elxie-activity` styles, which stay in `app/core-screens.css`. Links and the Free ride connection behaviour are unchanged.
- To return to the glossy adventure card, restore `components/home/HomeAdventure.tsx` and its stylesheet from `d9c7b6e`.
- Checked both sections in a headless Chromium render of a standalone mock-up at 398px. All 43 tests, typecheck, lint and the production build passed. The real Home page remains unverified in a browser.
- Reverted **Browse all chapters** to its glossy design from `d9c7b6e` at the user’s request. Its markup and rules are scoped to `.browse`, `.map` and `.mascot` in [HomeAdventure.module.css](../../components/home/HomeAdventure.module.css); the flat chapter card is unchanged.

## Journal sticker book

- Started from `ui-redesign` commit `b0ed0ba`. Restyled [the Journal page](../../app/journal/page.tsx) with a scoped [stylesheet](../../app/journal/Journal.module.css). The shared `Stamp` component and `Preview.module.css` are unchanged; the Journal only overrides stamp border, fill and tilt inside its own grid. Links, labels and the zero progress values are unchanged.
- To return to the previous Journal, restore `app/journal/page.tsx` from `b0ed0ba` and remove `app/journal/Journal.module.css`.
- Checked the layout in a headless Chromium render of a standalone mock-up at 398px. All 43 tests, typecheck, lint and the production build passed. The real page remains unverified in a browser.

## Home adventure card sky

- Toned down the sunshine chapter card to a light blue background from the new `public/brand/play/sky.svg`, with a soft blue ledge and edges on the white pill, arrow and scene window so they stay distinct on the clouds. Browse all chapters is unchanged. Checked in the standalone headless Chromium mock-up; all 43 tests, typecheck, lint and the production build passed. The real Home page remains unverified in a browser.
- Gave the Choose your play tiles matching scenes (`public/brand/play/bg-ride.svg`, `bg-adventure.svg`, `bg-programs.svg`, `bg-journal.svg`) on lighter fills and ledges, with a short fade at the bottom so labels stay readable. Checked in the same mock-up; all 43 tests, typecheck, lint and the production build passed.

## Home robot card introduction

- Reduced the robot square to 86% of the card width and added “Hello, I am ELXIE!” under the avatar, above the bottom-edge controls. Checked in a standalone headless Chromium mock-up; typecheck and lint passed. The real Home page remains unverified in a browser.
- Tapping the avatar now plays the login greeting’s hand wave (four .57s swings from `elxie-wave.svg`, same pivot) instead of opening the fullscreen pet dialog, which was removed with its mood text. Each tap restarts the wave; reduced motion shows the hand without swinging. Checked mid-wave in the mock-up.


## Journal chapter nature scenes

- Gave the four Journal chapter pages vector nature backgrounds in `public/brand/journal/` (a top detail and a ground strip per page: meadow, blossom, sunflower and river) with ELXIE standing on the ground at the bottom right. Fills are lighter to match the Home tiles; the stamps, links and labels are unchanged. The cover card stays plain lilac.
- Checked all four pages in the standalone headless Chromium mock-up. All 43 tests, typecheck, lint and the production build passed. The real page remains unverified in a browser.
- Defined the chapter page edges like the Home avatar square: a 2px inner rim and a soft inner glow in each chapter colour, the existing ledge and a soft tinted drop shadow. Checked in the mock-up; tests, typecheck, lint and build passed.

## Programs and Playground previews

- Started from `ui-redesign` commit `57a73ac`. Restyled [Programs](../../app/programs/page.tsx) with a scoped [stylesheet](../../app/programs/Programs.module.css) and a new `public/brand/programs/garden.svg`. The editor links, saved-workspace lookup and labels are unchanged.
- Restyled the Playground previews in [Preview.module.css](../../components/adventure/Preview.module.css): chapter colours, edges matching the Journal pages and nature scenes on the header cards. [Preview.tsx](../../components/adventure/Preview.tsx) swaps the shared `Card` and `StatusPill` wrappers on the mission page for local panels and material chips; content is unchanged. The shared `Stamp` styles are untouched. Added `--candy-*` and `--scene-*` chapter variables beside the existing chapter colours in `app/core-screens.css`.
- Checked Programs, the chapter list and a mission page in standalone headless Chromium mock-ups with placeholder scenes. All 43 tests, typecheck, lint and the production build passed. The real pages remain unverified in a browser.

## Programs orange theme

- Replaced the pink garden on Programs with the Home robot square’s orange theme: the same radial glow stops, an orange inner glow and soft drop shadow on both cards, floating blocks from the new `public/brand/programs/blocks.svg` and a `#C2410C` Blocks button (white text above 4.5:1). `garden.svg` is no longer used and stays for a possible restore. Checked in the standalone mock-up; all 43 tests, typecheck, lint and the production build passed.
- Fixed a stylesheet-order risk on Programs: the orange **Start a program** class had the same specificity as the shared `.elxie-button` variants, so its colour depended on load order. It now uses a doubled class selector.

## Glossy buttons on Adventure

- Moved Home’s glossy **Browse all chapters** markup and styles from `HomeAdventure` into [GlossyButton](../../components/ui/GlossyButton.tsx) with its [stylesheet](../../components/ui/GlossyButton.module.css), wrapped in its own inline-size container so the `cqw` sizing matches Home on any page. Home renders it unchanged; the Adventure page uses it for **Browse chapters** (map icons) and **My Explorer Journal** (book icons). The trail and its cards are unchanged.
- Checked both buttons in a standalone headless Chromium mock-up. All 43 tests, typecheck, lint and the production build passed. Home and Adventure remain unverified in a browser.

## Playground previews restored

- Following the selective restore in the [UI redesign workflow](../app-ui/UI_REDESIGN_WORKFLOW.md), restored `components/adventure/Preview.tsx`, `components/adventure/Preview.module.css` and `app/core-screens.css` from `f419cab^`, undoing the candy chapter colours and nature scenes on the Playground chapter list, mission lists and mission pages. No later commit had changed these files and nothing else used the removed `--candy-*` and `--scene-*` variables. The Journal and Programs keep their own styles. All 43 tests, typecheck, lint and the production build passed.

## Continuous Adventure road

- Started from `ui-redesign` commit `781796f` and a reference map supplied by the user. Each chapter’s `Road` now enters from the centre above its trail and leaves through the centre below it, reaching `ROAD_REACH` units past each end so consecutive stretches meet under the Wake up and milestone stops. The road SVG overflows its region; regions, banners and gates are positioned so later regions, banners and stops cover it in the right order. Chapter colour variables now also apply to each milestone, which became a ringed white stop on the road.
- Card styles for regions, banners, stops and scenery are unchanged. The reach is tuned for one-line banners at the 10.5rem minimum row height; a banner that wraps to two lines on a very narrow screen can leave a small gap above it.
- Checked all four chapters in a standalone headless Chromium mock-up at 398px. All 43 tests, typecheck, lint and the production build passed. The real page remains unverified in a browser.

## Game data and sync proposal

- Added [GAME_DATA_AND_SYNC.md](../gameplay/GAME_DATA_AND_SYNC.md), drawn from the *ELXIE Game Guide* (24 November 2026), `data/adventures.ts`, the development plan, the JSON contract and the Blocks spec in the firmware repository. It proposes the mission catalogue fields, per-mission checks for all 22 missions, robot flash stores, the progress event, phone IndexedDB stores, MongoDB collections, the sync sequence and the data for the 2.6 bonus and rule missions 3.3–3.5. Proposed fields are marked and need firmware agreement; no protocol, code or schema changed.
- Recorded open decisions: checkable ★★ definitions, "2 different objects" on a distance sensor, open thresholds, grid size, `rule_upload` versus Blocks bytecode, event log sizing, catalogue versioning and the card ID format. Linked it from `docs/README.md`.

## Game data and sync decision review

- Added [Game data and sync decisions](../gameplay/GAME_DATA_AND_SYNC_DECISIONS.md) with ten priority questions, all 22 second-star candidates, physical testing needs, progress and recovery choices, and firmware follow-ups. Recommendations remain open for review.
- Linked the checklist from [the docs index](../README.md). Left the original game data and sync proposal unchanged.

## Documentation folders

- Grouped guides under planning, gameplay, app-ui, firmware and testing-and-release. Moved the UI history into logs and retained the legacy game archive.
- Rebuilt the [documentation index](../README.md) by topic, linked it from the repository README and updated relative links, plan references and the source comment in `types/protocol.ts`.
- Checked local links and section anchors across the docs and ran `git diff --check`. Verified that only link destinations changed inside the [game data proposal](../gameplay/GAME_DATA_AND_SYNC.md). No runtime behaviour changed.

## Two-profile switcher

- Reworked the [profile picker](../../components/ProfileCards.tsx) and [its layout](../../components/FamilySetup.module.css) around two rounded square tiles on a sky-blue background. Added dedicated [Owl and Turtle portraits](../../public/brand/profiles/) and kept the shared avatars on other screens unchanged.
- Kept the [existing profile actions](../../components/FamilySetup.tsx), card labels and reminder about inserting the physical card. One child leaves the second tile available for adding a child.
- Typecheck, lint and all 43 tests passed. Used Node with the tsx loader because the sandbox blocked the npm test runner’s IPC socket. Checked rendered markup for one and two children. Chromium was blocked, so the visual layout, signed-in interactions and robot behaviour remain unverified.
- Stopped the sandboxed production build after it stalled during compilation for over three minutes. The build remains unverified.

## Gameplay alignment with the core documents

- Reviewed the six [core documents](../core-docs/) and updated the [documentation index](../README.md) to distinguish current guidance from earlier planning and firmware references.
- Reworked the [data plan](../gameplay/GAME_DATA_AND_SYNC.md) around robot authority, screen data needs, record scope, live readings, revision and generation checks, snapshot recovery, separate local and cloud confirmation, explicit 2.6 execution and the two-child 1.1 integration gate.
- Updated the [mission guide](../gameplay/ADVENTURE_MISSIONS.md) with ten Milestone 1 acceptance rows and separated later previews. Replaced the earlier checklist with a [decision register](../gameplay/GAME_DATA_AND_SYNC_DECISIONS.md). The product owner left goal detail, retained history and the 2.6 edited-run criterion open. No protocol, firmware, app or database changes in this documentation pass.
