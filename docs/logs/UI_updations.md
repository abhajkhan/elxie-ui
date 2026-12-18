# ELXIE Companion App UI updates

**16 December 2026** · Session change log

The final flow combines the prototype’s two-card setup with automatic profile restoration for returning families. Parents can complete setup without a physical robot.

## 1. End-to-end flow

| Starting point | What the parent sees |
| --- | --- |
| New parent | Welcome → Create a parent account → Clerk verification → Set up ELXIE → Connect ELXIE → Add your child → Save profile → Who’s playing? → Tap a named card → Home |
| Returning parent with no children | Log in → Set up ELXIE → Complete the same setup steps |
| Returning parent with saved profiles | Log in → Home for the last known robot card, falling back to the first saved child |
| Add a second child | Home → Add a second child → Name the child → Choose the unused card → Save profile → Who’s playing? |
| Switch children | Home → Switch profiles → Tap a named card → That child’s Home |
| Return from another tab | Settings or Playground → Home, with the selected child retained |

### Welcome and parent authentication

- Signed-out visits to `/` open `/welcome`. Signed-in visits to `/welcome` return to Home.
- The welcome screen uses the prototype’s ELXIE wordmark, smiling orange robot, ivory background, rounded buttons and four-second idle animation. Removed demo notes, simulated account instructions and the setup time estimate.
- **Create a parent account** opens `/sign-up`. **I already have an account** opens `/sign-in`. Both forms have a Back action and use the app’s typography and colours.
- Clerk handles account creation, verification, login and password recovery. The configured signup form showed username, email and password. Login accepted email or username and password. Children do not need separate credentials.
- A new tab or build signs out a restored Clerk session before showing the app or the requested login or signup form. Refreshing the same tab and build keeps the current login. Verification can finish across redirects.

### First-time setup and robot connection

After authentication, the app loads the parent’s family record. With no saved children, it shows a three-step setup with progress dots, Back controls and animated robot expressions.

| Connection choice | Behaviour |
| --- | --- |
| **Find ELXIE** | Opens the browser’s Bluetooth chooser, performs the existing handshake and reads device information. Shows connection progress, the connected device, retry and disconnect actions. |
| **Connect later** | Continues to child registration without hardware. The family can link a robot from Home later. |
| **Use robot simulator** | Enables simulated profile cards for this parent on this browser. Physical Bluetooth is optional. |

The connection screen explains unsupported browsers, cancelled selection and connection failures. A missing device ID does not block child registration. Replacing a saved device shows a warning. If family loading fails, parents can retry, continue without a profile and reload profiles from Home.

### Child registration and the profile picker

1. Enter a child’s name or nickname, from 1 to 14 characters after trimming.
2. Choose **Owl · Card A** or **Turtle · Card B**. Both cards appear side by side using the prototype artwork. Either card can be registered first.
3. The selected card has a highlighted border. A card already assigned to another child is disabled and shows the owner’s name.
4. **Save profile** opens **Who’s playing?**. The parent taps a named card to open that child’s Home.
5. With one child, the picker also shows **Add a child**. Home offers **Add a second child**. Both actions use the remaining card. Once both slots are filled, the add actions disappear.

**How this evolved during review** — An early version automatically assigned Owl and skipped the picker. The final version restores card choice and the picker after saving. Returning families still go directly to Home on login.

### Home, profile switching and navigation

- Home shows the selected child’s animal, name and card identity alongside **Switch profiles**. The existing robot controls, activities and challenge summaries remain accessible.
- Tapping a profile changes the app’s selection. If the connected robot or simulator has a different registered card active, Home explains which card to insert. Adding a sibling does not switch the robot’s active card.
- A new session uses the active card reported by a compatible robot, the simulator’s restored card or the last locally cached card for the linked robot. An unknown or missing card falls back to the first child.
- Family data, the selected child and the most recent card snapshot stay in the signed-in app shell across Home, Playground and Settings. Returning to Home no longer briefly shows **Family profiles** or **Opening profile…**. Starting a different session resets the in-memory selection.
- The white fixed header and its reserved space were removed. Home, Playground and Settings retain bottom navigation. Nested screens keep inline Back and Bluetooth controls.
- Settings now contains the account menu, sign-out action, robot connection details and robot/remote battery readings when connected.
- Existing game results are labelled **Family progress** because scores are still shared across children.

## 2. Robot profiles and simulation

### Try the complete flow without hardware

1. Choose **Connect later**, create a Turtle profile first and tap its named card.
2. On Home, choose **Simulate cards**. The simulator registers saved cards automatically.
3. Add the second child using Owl. Confirm Turtle is unavailable during registration.
4. Tap a named card, then use **Insert Owl** or **Insert Turtle** to emulate the robot’s card reader. Home follows the inserted card.
5. Use **Switch profiles** to view the other child. Check the reminder to insert the matching card.
6. Choose **Restart simulator**. The robot restores the last inserted card. Before any insertion, the first registered card remains the default.
7. Return from Settings and Playground to verify the current profile stays visible. **Exit simulator** returns to physical robot mode.

### Implementation and persistence

| Area | Changes |
| --- | --- |
| Parent and children | Clerk identifies the parent. MongoDB stores one document per parent in `families`, with up to two children and an optional robot ID. Each child has a generated ID, name, card and registration status. |
| Family API | `GET /api/children` loads the signed-in parent’s family. `POST` adds a validated child with an atomic duplicate-card and two-child check. `PATCH` updates the saved robot ID. |
| RobotLink | A common interface lists profiles, registers cards and subscribes to profile changes. Sync checks existing slots, rejects conflicting assignments and reads the list back after registration. |
| Bluetooth | The BLE adapter uses the existing protocol client when the robot advertises profile support. It handles profile list and registration requests and refreshes on profile card and robot status events. |
| SimRobot and SimRobotLink | Simulate card registration, insertion, restart, restoration and change notifications. Browser storage keeps registered card IDs and the last inserted card separately for each parent. |
| Storage boundaries | The simulator preference and simulated card state are local to the browser. The physical robot’s last card is cached separately by parent and device. Child profiles created while simulating still use the family API. |

### Current limits

- Physical card registration and active-card reporting still need validation on compatible firmware. The provisional reader IDs are `10100101` for Owl and `01011010` for Turtle.
- Saving a child creates a pending registration. The UI reads confirmation from the robot’s profile list. The current API does not persist that confirmation back to the child record.
- A saved robot ID records the family’s pairing preference. Exclusive hardware ownership is not enforced.
- The simulator covers profile cards and player changes. Driving, mission execution and separate per-child game progress remain outside this implementation.

## 3. Visual consistency and reliability

- Reused the prototype’s orange robot and its happy, curious, thinking, excited and confused expressions. Idle motion respects reduced-motion preferences. Driving controls keep the robot still.
- Updated the shared mascot, dashboard, fullscreen robot, connection dialog, controller, Colour Quest, offline screen, favicon and installable app icons. The icon generator now uses the orange SVG.
- Addressed the reported hydration mismatch and undefined component during the transition from signup to Home. The shared shell now renders the dashboard around the setup flow.
- Updated the service worker cache version and restricted caching of Next.js static assets to immutable responses to prevent stale development bundles. Private pages, API responses and React Server Component requests continue to bypass the asset cache.

## 4. Verification completed

- All 33 automated tests passed. TypeScript, targeted ESLint and whitespace checks passed.
- Mobile-width Chromium checks with sample data covered Turtle-first registration, a disabled used card, adding Owl, switching profiles, the mismatch reminder and session restoration.
- Four simulated returns from Settings and Playground produced one initial family fetch, no intermediate loading screen and no change to the selected child.
- Clerk form rendering was checked locally. The signed-in signup choice was checked with simulated sessions. Live account creation, production database writes and physical card registration were not verified end to end.

## 5. Main implementation files

- [Welcome](../../app/welcome/page.tsx), [signup](../../app/sign-up/%5B%5B...sign-up%5D%5D/page.tsx), [login](../../app/sign-in/%5B%5B...sign-in%5D%5D/page.tsx) and [authentication styling](../../components/ui/AuthScreen.tsx)
- [App shell](../../components/AppShell.tsx), [navigation layout](../../components/AppChrome.tsx), [Home dashboard](../../components/HomeDashboard.tsx) and [Settings](../../app/settings/page.tsx)
- [Family setup](../../components/FamilySetup.tsx), [profile cards](../../components/ProfileCards.tsx), [child Home](../../components/ProfileHome.tsx), [family validation](../../lib/family.ts) and [family API](../../app/api/children/route.ts)
- [RobotLink](../../lib/robot/RobotLink.ts), [BLE adapter](../../lib/robot/BleRobotLink.ts), [SimRobot](../../lib/robot/sim/SimRobot.ts) and [simulator adapter](../../lib/robot/sim/SimRobotLink.ts)
- [Shared robot](../../components/ui/ElxieRobot.tsx), [icon generation](../../scripts/generate-brand-icons.mjs) and [service worker](../../public/sw.js)

## 6. Profile controls, parent settings and child navigation

### Profile and Settings buttons

- Home now has two adjacent icon buttons beside the child’s name. Tap the people icon to switch profiles. Hold the lock for 1.5 seconds to open Settings.
- The lock fills during the hold. Releasing early, moving away or losing focus cancels the action. A short press shows a hint. Enter and Space support the same hold with a keyboard.
- Settings contains the account, sign-out, Bluetooth, battery and firmware controls. Leaving Settings locks it again. Direct links to locked Settings or firmware return to Home. The lock appears only on Home, including when family loading fails and the parent continues without a profile. This gesture is a UI safeguard. Clerk still handles authentication.

### Bottom navigation

| Tab | Destination |
| --- | --- |
| [Home](../../components/HomeDashboard.tsx) | Selected child, ELXIE and play shortcuts. Free Ride remains accessible here. |
| [Adventure](../../app/adventure/page.tsx) | A trail through the current games, with level completion and stars for each stop. |
| [Programs](../../app/programs/page.tsx) | Open ELXIE Blocks or resume the latest workspace saved on this device. Closing the editor from this flow returns to Programs. |
| [Journal](../../app/journal/page.tsx) | Family-wide stars, level stamps and discoveries from completed challenges. |

The new [bottom bar](../../components/BottomNav.tsx) replaces the earlier Home, Playground and Settings tabs. Playground remains available through **All games**. Free Ride has no separate tab.

Mobile-width Chromium checks with sample data covered the icon-only switcher, [unlock animation](../../components/SettingsAccess.tsx), early release, successful hold, relocking, firmware access and all four tabs.

## 7. Home battery indicators and lighting controls

- Removed **Lights** and **Robot lights** from [Home](../../components/HomeDashboard.tsx), including the Home colour wheel and LED commands. The existing [Free Ride controller](../../components/ControlPanel.tsx) retains its lighting controls.
- Placed the **Robot** and **Remote** battery gauges together below ELXIE’s avatar and moved **Trust** beside the robot description. **Journal** fills the former Robot lights tile in the play grid.
- Home and [Settings](../../app/settings/page.tsx) share the same [battery indicators](../../components/ui/BatteryIndicators.tsx). Each device has a rounded gauge and percentage based on Bluetooth telemetry. Normal readings use teal. Readings below 20% use a red warning treatment.
- A dash indicates an unavailable reading. A reported 0% remains visible. Disconnecting clears both displayed readings, and a missing remote reading leaves the robot gauge available.

All 33 project tests, TypeScript and targeted lint checks passed. Five additional render checks used simulated readings to cover normal levels, the 20% threshold, zero charge, missing or invalid readings, and disconnection. Physical battery readings remain unverified.

## 8. Compact battery display on Home

- Restored **Trust** to its original position on the left below the robot and description.
- Replaced the full-width battery row with small Robot and Remote readings stacked in the former **Lights** position on the right. Settings keeps the larger gauges.

## 9. Home cleanup and mission previews

### Home

- Removed **Link ELXIE**, **Manage ELXIE**, **Simulate cards** and the simulator control panel from Home. The initial setup choices, Bluetooth controls in Settings and the underlying robot adapters remain available.
- Removed the old game progress carousel and standalone connection button. The adventure section opens the first chapter or the full Playground catalogue. Free Ride retains its connection prompt. Trust and the compact battery readings stay in place.

### Playground and Adventure

[Playground](../../app/playground/page.tsx) now lists four illustrated chapters. The [Adventure map](../../app/adventure/page.tsx) follows a winding route from Wake Up to the ELXIE Licence. Both views use the same [22 mission previews](../../data/adventures.ts) from the supplied prototype.

| Chapter | Theme | Missions |
| --- | --- | --- |
| Hello, ELXIE! | Driving and control | 1.1–1.4 |
| Card Magic | Instructions and order | 2.1–2.6 |
| ELXIE Can See! | Senses and rules | 3.1–3.5 |
| Road Builders | Tracks and speed | 4.1–4.7 |

- Tap a chapter to see its missions, or open a numbered stop directly from the map. Each [preview](../../components/adventure/Preview.tsx) includes an [illustration](../../components/adventure/Scene.tsx), a task, materials, hints, star goals and a learning takeaway. Missions with step-by-step instructions include an expandable guide.
- Old game links return to Playground. The Blocks editor remains available through Programs. Existing game records have been preserved.

### Explorer Journal

The [Journal](../../app/journal/page.tsx) shows the selected child’s name and animal, four chapter groups and 22 empty stamps. Each stamp opens its mission preview. These screens do not start games, send mission commands or award progress. Counts start at zero until robot-reported mission results are integrated.

### Verification

All 35 tests passed, along with TypeScript and targeted lint checks. An isolated mobile-width Chromium run with a sample child covered Home, Playground, Adventure, Journal, all four chapter views and all 22 mission previews. A separate route check with mocked Next.js navigation covered legacy redirects and the Blocks entry point.

## 10. Journal star rows

Each [Journal](../../app/journal/page.tsx) stamp now shows the game name, mission number, icon and three outlined stars. The stamps wrap into columns to suit the screen width. Tapping a stamp opens the game’s three star goals. All stars stay empty until mission results are available.

## 11. Adventure trail

The [Adventure map](../../app/adventure/page.tsx) gives each stop more vertical space and each chapter its own landscape colors. A wider dashed trail connects the numbered stops. Mini ELXIE, owl and turtle avatars appear between games alongside flowers, trees and sparkles. The avatars stay still when reduced motion is enabled. All 22 stops still open their mission previews.

## 12. Back to Adventure

The top Back button on every [game and chapter preview](../../components/adventure/Preview.tsx) now returns directly to the Adventure map, skipping the chapter list.

## 13. Login sessions, Settings access and button clipping

### Login and signup

- [LoginSession](../../components/LoginSession.tsx) checks a tab-specific marker for the current build before loading the app or syncing the parent account. Refreshing the same tab keeps the approved login. A fresh tab or different build without a matching marker signs out the restored Clerk session.
- **Create a parent account** opens a fresh signup form even when the tab already has an approved login. The previous “You’re already signed in” prompt was removed. The [session checks](../../lib/ui/loginSession.ts) allow a newly created session to finish verification across redirects.
- Automatic sign-out clears the local progress cache and can sign out other tabs sharing the same Clerk session.

### Settings

Removed the lock from profile loading, the introduction, robot connection, child registration and the child picker. Parents can open [Settings](../../components/SettingsAccess.tsx) by holding the Home lock for 1.5 seconds. Direct visits to locked Settings or firmware return to Home.

### Button clipping

The [shared login and signup form](../../components/ui/AuthScreen.tsx) now has horizontal padding so Clerk’s card no longer clips button edges, input borders or focus outlines. The [Welcome and authentication grids](../../components/ui/AuthScreen.module.css) can shrink to fit narrow screens.

### Verification

- All 39 tests passed, including four [login session tests](../../lib/ui/loginSession.test.ts). TypeScript and targeted lint checks passed. Repository-wide lint still reported unrelated errors.
- Chromium checks at 320, 360, 390 and 768 px confirmed the fix on login and signup. No additional button clipping was found on Welcome, setup, child registration, the profile picker, Home, Adventure, Journal, Playground, Programs or Settings.
- Signed-in layout checks used simulated family data. Live Clerk login, signup and session restoration were not tested end to end.

### Fork sync · 17 December 2026

- Resolved the test script conflict in [package.json](../../package.json) by keeping both the login session and progress store tests. Retained the upstream .mjs icon generator.

## 17 December 2026 · Documentation

Moved daily developer logs to [logs](./) and the former game specifications to [archive/legacy-games](../archive/legacy-games/). See the [17 December log](Developer_Log_2026-12-17.md) for the full change record.

Added a [guide index](../README.md) covering design, navigation, all 22 missions and testing. The [release checklist](../testing-and-release/RELEASE_READINESS.md) now separates historical results from candidate checks. The [protocol note](../firmware/Communication_JSON_Contract.md) distinguishes legacy game results from planned mission progress.

### Developer controls

Added a floating **DEV** button in development after the first dashboard visit. The [panel](../../components/DeveloperControls.tsx) can replay the login greeting at normal or half speed without changing the current session.

### Login greeting

After signup or a fresh sign-in, [ELXIE](../../components/LoginGreeting.tsx) jumps into the center, waves on the viewer’s left with the thumb facing inward and says “Hi, I’m ELXIE!” in a thought bubble. Tap to skip or wait 3.6 seconds. Reduced motion shows a still greeting. Refreshing an approved session and returning to Home do not replay it.

The Connect ELXIE popup waits for the login greeting to finish or be skipped. Home continues loading in the background.

### UI redesign workflow

Added a [Git workflow guide](../app-ui/UI_REDESIGN_WORKFLOW.md) for saving the pre-redesign reference, comparing screens and restoring individual components while retaining unrelated work.

### Home robot card

[ELXIE’s card](../../components/home/RobotCard.tsx) now has a circular amber background and metallic rim. Tap the floating avatar to make ELXIE wave, as in the login greeting, the heart for Trust or the battery for connection status and the existing Robot and Remote readings. The battery symbol opens the readings and stays the same at every charge level. Data sources and scoring are unchanged.

### Home profile controls

Matched the profile row to the dashboard reference with a cyan animal badge, navy explorer name and glossy orange profile and Settings buttons. The Settings lock retains its 1.5-second hold gesture.

### Home adventure card

The [Home adventure section](../../components/home/HomeAdventure.tsx) pairs a new ELXIE archway illustration with the first chapter’s title, mission count and theme. The entire card opens that chapter. The orange **Browse all chapters** button opens Playground.

### Home play cards

The [four play cards](../../components/home/PlayCards.tsx) use glossy blue, gold, pink and purple artwork with live labels. The full Free ride card opens the connection prompt while offline and the controller when connected. Adventure, Programs and Journal keep their existing destinations.

**Reverted 17 December 2026.** Home shows the original four tinted activity tiles again, restored from commit `4c9450b`. The PlayCards component, its styles and artwork remain in the repository unused. Restore `components/HomeDashboard.tsx` from `2a747b2` to bring them back.

The tiles now use a flat “candy” style shared with the adventure cards: soft vector scenes on sky, sunshine, bubblegum and mint (a road with cones, a sandy trail to a flag, floating code blocks on dotted paper and a lined journal page with stars), a darker bottom ledge that presses down on tap, a white sticker with a vector prop (controller, map, code blocks or journal) and ELXIE peeking from the corner. Props live in `public/brand/play/` and styles in [PlayTiles.module.css](../../components/home/PlayTiles.module.css).

### Home adventure cards, flat candy style

The chapter card has a light blue vector sky (clouds, birds and a pale sun) with a vector trail scene behind ELXIE, a white chapter pill and a white round arrow. **Browse all chapters** keeps its original glossy orange button with the star, map, pin and peeking ELXIE. The chapter card’s glossy gradients, stars and archway artwork are no longer used; `public/brand/home-adventure.webp` remains for a later restore.

### Profile picker

**Who’s playing?** now starts near the top of the screen instead of centring vertically, so the robot and player cards sit higher.

### Journal sticker book

The [Journal](../../app/journal/page.tsx) follows the Home flat candy style. A lilac cover shows the child’s animal on a tilted white sticker, a peeking ELXIE and white tallies for missions and stars. Each chapter is a vector nature page with ELXIE in the corner: a sunny meadow with trees, a cherry-blossom garden with tulips and a butterfly, a sunflower field with a bee, mushrooms and a ladybird, and snowy mountains with a river and pines. Each page has a numbered badge, a round arrow to the chapter and white dashed sticker slots for its missions. Progress still reads zero until robot scoring arrives; nothing is fabricated.

### Programs

The [Programs page](../../app/programs/page.tsx) uses the Home robot square’s orange theme: a warm radial glow with an orange inner glow and soft shadow, floating code blocks and stars around ELXIE, and a deep orange **Start a program** button. **My programs** is a matching glowing card with a folder sticker.


### Adventure page buttons

**Browse chapters** and **My Explorer Journal** on the [Adventure page](../../app/adventure/page.tsx) now use Home’s glossy orange **Browse all chapters** design, including the star and peeking ELXIE. The Journal button shows a book and sparkle instead of the map and pin. All three buttons share [GlossyButton](../../components/ui/GlossyButton.tsx).

### Adventure map road

The [Adventure map](../../app/adventure/page.tsx) now has one continuous road. It starts at **Wake up**, passes behind each chapter banner, zigzags through the mission stops and leaves each chapter through its milestone (Feed Me!, Your cards become blocks, Open the sealed envelope, ELXIE Licence) into the next. Wake up and the milestones are white stops ringed in their chapter colour on the road. Chapter scenes, banners, stops and trail friends keep their existing styles.

### Adventure progression testing · 17 December 2026

- Added a development-only Adventure simulation to the [DEV panel](../../components/DeveloperControls.tsx), available directly on the signed-in map. Set 0–3 test stars for the latest mission, unlock the next stop or reset to 1.1. The in-memory simulation survives navigation and clears on refresh or sign-out. It never writes to a profile or robot.
- Added tests for single-step advancement, preserving test stars, invalid values, the final stop and reset.
- Added locks and three star slots to each [map stop](../../app/adventure/page.tsx). ELXIE marks the most recently opened mission. The chapter colour follows the road up to that stop, and the map scrolls there on advance or reset. Locked stops stay off the tab order. Chapter previews remain available separately.
- Typecheck and lint passed. All 44 tests passed via Node with the tsx loader after the sandbox blocked the npm test IPC socket. Verified rendered markup at all 22 unlock positions. The production build timed out after 90 seconds and Webpack could not parse TypeScript configuration output. Browser interaction and robot scoring remain unverified.
- Corrected the [road alignment](../../app/adventure/page.tsx) by ending curves at the exact centre of each chapter edge and sizing straight connectors from the [layout gaps](../../app/adventure/trail.module.css). The approach to each mission runs vertically through the stars. The coloured and remaining paths share the same geometry.
- Alignment checks passed for the rendered SVG endpoints and all mission centres across 22 unlock states. Typecheck, lint and 44 tests passed using the same Node test fallback. The sandboxed build timed out. Browser layout remains unverified.

### Unlockable Adventure milestones

- Added Wake up and each chapter milestone to the shared trail order. DEV starts with all 27 stops locked and can reset to that state. Each unlock moves ELXIE and extends the route. Only the 22 missions accept test stars.
- Added lock icons and current-stop highlighting to the five extra stops. Outside simulation, retained the existing starting position at mission 1.1. Added tests for the full order, star totals and reset.
- Typecheck, lint and 44 tests passed via the Node test fallback after the npm test socket was blocked. Checked rendered markup for all 28 map states including the locked start. Production build timed out. Browser and hardware interactions remain unverified.

### Home adventure card

- Connected [Your adventure](../../components/home/HomeAdventure.tsx) to the map’s latest unlocked stop. The chapter badge, title, mission count, theme, artwork and destination change together. Wake up and reset show Adventure 1. Each milestone keeps its own chapter until the next mission unlocks.
- Kept the original card layout and added matching illustrated scenes for Card Magic, ELXIE Can See! and Road Builders with different ELXIE expressions and chapter colours. Added tests for chapter selection across the trail.
- Verified rendered Home and map markup across all 28 states and inspected the four composed illustrations. Typecheck, lint and all 45 tests passed using the Node test fallback after the sandbox blocked the npm test socket. Production build timed out. Signed-in browser navigation and live robot integration remain unverified.

### Browse chapters

- Redesigned [Browse chapters](../../app/playground/page.tsx) with a sky-to-mint background, illustrated hills, a waving ELXIE, chapter and mission totals, and the shared glossy map button.
- Shared the [illustrated chapter card](../../components/adventure/ChapterCard.tsx) with Home to keep all four landscapes, expressions and colours consistent. Cards stack on phones and use two columns on larger screens. All chapter preview links remain available.
- Typecheck and lint passed. All 45 tests passed via Node with the tsx loader after the npm test socket was blocked. Verified rendered headings, chapter and map destinations, all 28 Home states and the composed mascot artwork. Production build timed out. Full browser layout remains unverified.

### Programs and Journal backgrounds

- Added [illustrated page backgrounds](../../app/illustrated-page.module.css) to Programs and My Explorer Journal. Programs uses a dotted peach and pink sky, a block sticker and a flower garden. Journal uses faint notebook lines over blue, lavender and mint, with an open book and a meadow. Reused existing vector art and kept the cards, controls and links unchanged.
- Typecheck, lint and all 45 tests passed via the Node fallback after the test socket was blocked. Verified CSS compilation, vector paths and rendered page links. Production build timed out and browser visuals remain unverified.

### Blue Programs background

- Replaced the pink Programs background and garden with a blue gradient, scattered interlocking blocks, and a dotted trail through colourful block stacks on blue hills. Left Journal and the program controls unchanged.
- Verified CSS compilation, both rendered pages and the new vector artwork. Typecheck, lint and 45 tests passed using the Node test fallback after the sandbox blocked the npm test socket. Production build timed out and full browser layout remains unverified.

### Full-width Home robot card

- Moved the Home profile, switch and settings controls inside the [robot card](../../components/home/RobotCard.tsx). Extended the orange background to the top and both sides of the screen with square top corners and rounded lower corners. Kept safe-area padding around the controls and capped the avatar size on wide screens.
- Kept the trust, battery and Bluetooth buttons on the lower edge and the Adventure and play sections at their existing width.
- Typecheck and lint passed. All 45 tests passed using Node with the tsx loader after the sandbox blocked the npm test socket. Compiled the card CSS and verified rendered markup with mock profile controls and offline robot state. Production build timed out. Browser layout, physical safe areas and hardware interactions remain unverified.

### Chapter mission lists

- Redesigned the four [chapter mission lists](../../components/adventure/ChapterPreview.tsx) with blue, pink, amber and lavender backgrounds, the matching ELXIE portrait and landscape, numbered mission cards and a gold trophy treatment for each final challenge.
- Added direct navigation to both the map and Browse Chapters. Kept every mission preview accessible and left individual instruction pages unchanged. Lists use one column on phones and two on wider screens.
- Verified rendered navigation and all 22 mission links and detail pages. Both CSS modules compiled. Typecheck, lint and 45 tests passed using Node with the tsx loader after the npm test socket was blocked. The production build timed out and browser visuals remain unverified.

### Parent sign-up investigation

- Checked the two entry points and Clerk’s built-in SignUp form. Adjusted the [auth form gutters](../../components/ui/AuthScreen.module.css) on narrow screens to allow for a 300px Turnstile widget and the existing card padding. Welcome and family setup retain their spacing. No authentication or challenge settings changed. The live failure has not been reproduced.
- Found Turnstile error 600010 in the local browser log before the missing-widget warning. Added a collapsible recovery option below Clerk’s sign-up form. Restarting uses a full GET to /sign-up without submitting credentials. Kept Clerk’s routing and protection intact. A successful live challenge remains unverified.
- Typecheck and lint passed. All 45 tests passed via the Node test fallback after the sandbox blocked the npm test socket. Checked calculated form width and rendered recovery markup with a mock Clerk form. Production build timed out. Neither Google nor password sign-up was tested against live Clerk.

### Development account reset

- Reset the requested development account’s family and game progress in a single database transaction. Verified that the parent record remains and no family or progress records remain for that account. No credentials, user identifiers or child details are recorded here. Browser storage and physical robot state were not accessed.
- Repeated the development reset on request. Removed the newly created family record and verified that the parent record remains with no family or progress records. Browser and robot storage were unchanged.

### Seasonal Adventure map · 18 December 2026

- Created a [watercolour backdrop](../../public/brand/adventure-seasons.webp) based on the supplied reference. The two panels cover spring through summer and autumn through winter, with space for live map labels.
- Reworked the [map](../../app/adventure/page.tsx) and [trail styles](../../app/adventure/trail.module.css) into one scrolling landscape. Shared curve coordinates align the stops with the road. Owl and turtle appear at bends, ELXIE marks the current stop, and chapter browsing and the Journal remain available below the trail.
- Adjusted the title and chapter banner spacing after spotting a wrapped Adventure heading at 320px.
- Typecheck, lint, all 45 tests and the production build passed. Checked static Chromium renders at 320px, 390px and 768px. Signed-in interaction and physical robot behaviour were not tested.
- Restored Browse chapters above the map, directly below the Adventure heading. My Explorer Journal stays below the trail.

### Colourful Explorer Journal · 18 December 2026

- Restyled the [Journal](../../app/journal/page.tsx) with a golden cover, the selected explorer’s mini avatar, a dotted background and bright chapter banners. Reused the Adventure landscape across the four seasons.
- Added owl and turtle companions beside each stamp count and ELXIE illustrations in spare grid spaces. Kept existing mission previews and scoring behaviour.
- Tightened the cover totals on narrow screens. Verified static Chromium layouts at 320, 390, 430 and 768px and all 26 preview link destinations. Typecheck, lint, tests and production build passed. Signed-in and hardware behaviour were not tested.

### Adventure stamps in the Journal · 18 December 2026

- Connected the Journal to the same in-memory trail as Adventure. A first star earns one gold stamp, with up to three filled stars. Locked previews remain accessible. Wake up and milestones do not count.
- Replaced fixed totals with chapter and overall counts. Labelled simulated and unavailable progress, clarified the developer panel description and added progress tests. No simulated results are saved to child profiles.
- Verified typecheck, lint, all 47 tests and production build. Static Chromium previews showed earned, unlocked and locked cards with six stamps and 12 test stars across two chapters. Live hardware and signed-in navigation were not tested.

### Pastel Journal stamps · 18 December 2026

- Tried six pastel SVG illustrations, then reverted them at the user's request. Restored the compact game mode icons and previous stamp layout while retaining Adventure progress tracking.

### Candy play cards · 18 December 2026

- Switched [Home](../../components/HomeDashboard.tsx) to the existing glossy ELXIE play illustrations in blue, mango, pink and grape. Styled the [titles and captions](../../components/home/PlayCards.module.css) with tilted bubble lettering, coloured outlines and bright labels along the lower edge.
- Preserved all four destinations and the Free ride connection check.
- Typecheck, lint and all 47 tests passed using the Node test fallback. Checked static Chromium previews at 320, 390 and 540px and verified navigation with mocked connection states. The sandboxed production build timed out. No live hardware test.

### Programs readability · 18 December 2026

- Enlarged [Programs](../../app/programs/page.tsx) headings, instructions, editor action and saved workspace name. Placed text on light surfaces clear of the illustrations, paired the folder with the section heading and highlighted Save and Open in the file tip. Kept the editor links and device storage logic unchanged.
- Checked the empty and saved workspace layouts in static Chromium previews at 320px (including a long name), plus the empty layout at 390px and 540px. Verified editor link destinations. Typecheck, lint and all 47 tests passed with the Node test fallback. The sandboxed production build timed out. Live editor and hardware interaction were not tested.
- Reused Home’s [glossy orange button](../../components/ui/GlossyButton.tsx) for Open editor and Start a program, with a Blocks icon, sparkles and peeking ELXIE. The saved workspace link is unchanged.

### Raised Home Adventure cards · 18 December 2026

- Added a Home-only style to [ChapterCard](../../components/adventure/ChapterCard.tsx) with blue, pink, mango and violet finishes, bold outlined titles, raised edges and a tilted ELXIE scene. Home still follows the active chapter and Browse chapters keeps its original layout.
- Checked initial Chromium previews at 320, 390 and 540px. Separated mission counts from themes and replaced the clipped sparkle. Verified the final rendered labels and four links in HTML. A second browser check was declined. Typecheck, lint and all 47 tests passed using the Node test fallback. The sandboxed production build timed out.

### Illustrated Home banners · 18 December 2026

- Replaced the tilted Home chapter card with the supplied reference’s wide gold frame, raised cream panel, three decorative stars and orange arrow. Kept the chapter selection and links intact. Restored the shared Browse card to its original implementation.
- Reused the original archway and created matching illustrations for Card Magic, ELXIE Can See! and Road Builders. All four banners use live chapter text.
- Verified all four rendered chapter titles, mission counts, links and artwork references. Typecheck, lint and all 47 tests passed using the Node test fallback. The sandboxed production build timed out. The new banners have not been checked visually in a browser.

### Light blue child profile setup · 18 December 2026

- Updated the [name and card form](../../components/FamilySetup.tsx) for onboarding and adding a second child. Reused the [switcher portraits](../../components/ProfileCards.tsx) and rounded typography on a lighter blue background. Added a checkmark to the selected card and muted the portrait of a card already in use.
- Preserved name validation, card assignment, navigation, registration messages and profile saving.
- Checked static Chromium previews at 320, 390 and 580px with mock first and second child profiles. Verified the name limit, selected and unavailable cards and Save button states. Typecheck, lint and all 47 tests passed using the Node test fallback. The sandboxed production build timed out. Live saving and robot registration were not tested.

### Development family reset · 18 December 2026

- Removed the requested development family record in a transaction. Verified after commit that the parent record remains and no family or game progress records remain. Browser storage and the physical robot were untouched.

### Desktop Home layout · 18 December 2026

- Added a two-column [Home layout](../../components/home/HomeLayout.module.css) for landscape screens at least 60rem wide. Grouped the profile and ELXIE controls on the left, with the chapter banner, Browse all chapters and play choices on the right. Widened the bottom tabs on desktop Home only.
- Kept the same component tree and mobile styles so the layout can change with the viewport without duplicating controls or resetting state.
- Tightened spacing on shorter laptops after the initial 1024×640 preview. Checked static Chromium layouts with mock profile data at 960×690, 1024×640, 1280×720, 1366×768 and 1366×900. Phone comparisons at 320px and 390px matched the original pixels. Rechecked 390px after the desktop adjustment.
- Typecheck, lint, all 47 tests and the production build passed. Live authentication and physical robot interaction were not tested.
- Expanded the desktop robot panel to fill the left column of an equal split. Increased the profile icons and text, and sized the robot and status controls to the remaining panel space so the second-child action can still fit.
- Reduced the enlarged desktop robot panel by roughly 10% and scaled down the profile controls. Retained the equal columns, existing activity sizes and phone layout.
- Revised the desktop reduction to 20% total from the enlarged version, with the panel centered within its column.
- Shifted the desktop robot panel right to leave a 3vw gap before the activity cards, keeping both panel widths and the activity positions unchanged.
- Centered the desktop Home grid as a single group with equal outer margins. Removed the robot card offset and retained the same panel widths and 3vw gap.
- After the final sizing and centering adjustments, typecheck, lint and all 47 tests passed using the Node test fallback. The final layout has not been rechecked visually or with a successful production build.

### Home background · 18 December 2026

- Added a Home-only sky gradient and [vector scenery](../../public/brand/play/home-sky.svg) with a soft rainbow, clouds, sparkles and pastel hills. Kept the background behind the dashboard and clear of navigation, with no changes to controls or sizing.

### Shared desktop navigation · 18 December 2026

- Removed the Home-only condition from the [desktop navigation styles](../../app/mobile-shell.css). All routes with the shared bottom bar now use the same width, spacing and horizontal icon labels on landscape screens at least 60rem wide. Mobile styles, active tab logic and standalone routes are unchanged.
- Verified navigation markup on eight routes and compared the mobile rules with the previous version. Typecheck, lint, all 47 tests and the production build passed. No live browser or hardware checks.

### Desktop Adventure map · 18 December 2026

- Added a [landscape trail](../../app/adventure/page.tsx) at the desktop Home breakpoint. Mission rows alternate direction across a [wide seasonal painting](../../public/brand/adventure-landscape.webp). The turns connect through the existing milestones, with one set of links, scores and lock states for both layouts.
- Kept Browse chapters at the top, the Journal below the map and the vertical artwork and path on mobile.
- Previewed the horizontal map at 960px and 1366px in Chromium with simulated progress and compared the 390px portrait layout to the previous version. Gave right-side milestones their full label width and added clearance on smaller laptops after the preview.
- Fixed the pinched road at the row turns. The desktop road no longer clips along its left and right edges, and the curves into and out of each turn are rounded. The mobile road is unchanged.
- Reused the Home sky and pastel hills behind the whole Adventure page, in a fixed layer that does not affect layout.

### Desktop Journal · 18 December 2026

- Added a [desktop layout](../../app/journal/Journal.module.css) to the Journal at the shared landscape breakpoint (60rem). The cover is a full-width banner with the tallies on the right. The four chapter pages sit in two rows, five and seven columns wide, and each page's stamp grid always fills exactly two rows (2×2, 3×2, 3×2 with art, 4×2 with art), so the pages in a row match in height.
- All rules are inside the desktop media query. Mobile markup and styles are unchanged.
- Previewed a static copy of the page markup with the real stylesheets in Chromium at 1366px and 960px. The live page needs a login and was not checked.

### Mission preview pages · 18 December 2026

- Gave the [mission preview](../../components/adventure/Preview.tsx) pages the Home sky and pastel hills, and themed them in each chapter's colour. The picture, mission tags, title and location sit in one card, and ELXIE's line is a speech bubble. The details are white cards with coloured icons: Your job, You need (chips), Star challenges (1–3 stars per row), and folding How it works, Hints and What you'll discover. Star challenges now come before the folded sections, and the top bar links back to the mission's chapter.
- On desktop the picture and title stay on the left and the details fill two columns on the right.
- The sky is a copy of the Home rule, as on the Adventure page. Chapter previews and the Journal's stamp styles are unchanged.
- Rendered the real component to static HTML and checked it in Chromium at 537px and 1366px. The live route needs a login and was not checked.

### Star cursor · 18 December 2026

- Added a [star cursor](../../app/star-cursor.css) for mouse and trackpad users: a yellow star, and a pink star over links, buttons and other clickable controls. Text fields keep the text cursor, and disabled controls and existing special cursors (joystick, colour wheel) are unchanged. Touch screens are unaffected.
- Added a [star trail](../../components/StarTrail.tsx) of small fading stars in the Home sky colours. CSS cannot follow the pointer, so a small client component places the stars and CSS animates them. It runs only for a mouse, is off when reduced motion is requested and keeps at most 24 stars on screen.
- Rendered the cursor images and a frozen trail in Chromium. The live cursor and trail were not checked in a browser.

### Development account data reset · 18 December 2026

- Removed one development account's parent record and family record (two child profiles) in a transaction, as requested. Verified after commit that no parent, family or game progress records remain for the account. The login account, browser storage and the physical robot were untouched.

### Free ride developer bypass · 18 December 2026

- The Home Free ride card still opens the existing joystick controller at `/rc-mode` when a robot is connected.
- The development panel now has a Free ride "Open without robot" toggle. When it is on, the card opens the controller page with no robot connected instead of the connection dialog.
- The toggle exists only in development builds, resets on refresh, and does not enable any control: the joystick, lights, honk and performance buttons stay disabled until a robot connects.

### Free ride theme and ELXIE ride stage · 18 December 2026

- The [Free ride page](../../app/rc-mode/ride.module.css) now has the Home sky and hills behind it, white rounded cards and the Free ride blue from the Home play card. The joystick is a deep indigo-to-violet pad with a white rim, a golden halo and white arrows, with the Home card's golden button as its knob, so it stands apart from the sky. The controller's layout and behaviour are unchanged.
- Added a [ride stage](../../components/ride/RideStage.tsx) at the top of the Steering card: the ELXIE avatar from Home on a little road in the Home card's golden glow. When idle ELXIE floats; while the joystick moves, ELXIE leans into turns, grows when driving forward and shrinks when reversing, with rumble, dust puffs, rushing speed lines, moving lane markings and a speech bubble beside ELXIE ("Zoom zoom!", "Beep beep, backing up!", "Wheee!"). Offline it says "Connect me to ride!".
- The stage follows the joystick through CSS variables, so steering does not re-render the controller, and it sends nothing to the robot. It moves only while a robot is connected, as the joystick is disabled otherwise. Looping animations stop when reduced motion is requested.
- Rendered the stage states in Chromium. The live page needs a login and a robot and was not checked.

### Free ride: one Steering card · 18 December 2026

- Merged the Robot sensors and Quick actions cards into one vertical [Steering card](../../components/ride/RideControls.module.css): ELXIE's stage, the sensors, a short hint, then the joystick, in a column up to 30rem wide on every screen size.
- Heading and front distance sit in the centre of the sky above ELXIE in large display type that scales with the stage (up to 3.25rem). Tiles under the stage show the front left and front right obstacle sensors. The rear left and rear right readings are no longer displayed; they still count towards the "Obstacle detected" alert, which sits under the stage.
- Lights and Honk sit left of the joystick and Turbo (performance mode) right, as small gradient discs matching the pad: pink-violet, teal and orange-red, with a white rim, golden halo and white icons. Turbo glows when on, and a chosen light colour replaces the halo around Lights. They send the same commands as before and stay disabled until a robot connects.
- The page fills the screen height between the top and the bottom navigation, and ELXIE's stage takes whatever height the controls leave; the joystick sizes with the screen height (9.5–16rem). Removed the global Free ride and sensor styles this replaced.
- Rendered the page with a simulated connection in Chromium with no scrolling at 390 × 844, 1366 × 768 and 1920 × 1080. Phones shorter than about 700px still scroll slightly.

### Free ride developer preview · 18 December 2026

- The development panel is now available on the Free ride page, with two more toggles beside "Open without robot":
  - **Unlock controls**: without a robot, the joystick, Lights, Honk and Turbo work on screen and move ELXIE, and the card shows "Preview". Nothing is sent: joystick, light and honk commands still require a connected robot.
  - **Run mock readings**: plays a repeating pretend ride: heading turning, front distance rising and falling, the front left and right obstacle sensors and alert, a short pit alert, and ELXIE driving forward, turning, reversing and resting. Steering by hand takes over from the mock while dragging.
- The mock timeline is a pure function with a unit test. Both toggles exist only in development builds, reset on refresh and never store or send data.

### Developer panel: chapter unlocks and undo · 18 December 2026

- The Adventure simulation in the [development panel](../../components/DeveloperControls.tsx) has an "Unlock all of Chapter N" button for each chapter, which opens every mission and the milestone through that chapter. The trail opens in order, so earlier chapters open too; newly opened missions have no stars and earlier test stars are kept. A chapter's button is disabled once it is fully open.
- "Back one stop" undoes one step: it closes the most recently opened stop and forgets its test stars, and the panel stays open so it can be pressed repeatedly.
- Both are covered by a unit test. Like the rest of the simulation they exist only in development builds, change only on-screen test progress and reset on refresh.
- Typecheck, lint, all 47 tests and production build passed. Checked rendered controls across all 28 simulated trail states. Live robot interaction was not tested.

### Gameplay decision D1 · 18 December 2026

- Recorded Option B in the [decision register](../gameplay/GAME_DATA_AND_SYNC_DECISIONS.md) and [data plan](../gameplay/GAME_DATA_AND_SYNC.md). Individual objectives accumulate across attempts per child and mission. Added a replay example for the future shared fixture. No runtime or protocol changes.

### Gameplay decision D2 · 18 December 2026

- Recorded achievements-only retention for Milestone 1 in the decision register and game data plan. Deferred detailed practice history and usage statistics to future scope. No data collection or runtime changes.

### Gameplay decision D3A · 18 December 2026

- Updated the core, mission guide, decision register and sync plan for the four-card Dodge the Rock route and optional fifth physical celebration card. Clarified sequential insertion and Go on ELXIE. Kept the separate editor bonus under review in D3B.

### Free Ride Bat Ears · 18 December 2026

- Added mirrored SVG ears above the joystick with sky-blue, violet and pink gradients. Each front obstacle sensor independently lights its ear with a golden bloom.
- Moved the Front left and Front right readings beside the ears. Kept the existing alert, unavailable states and steering behavior.
- Verified left, right, both, clear and stale readings in a simulated React render. All 58 automated tests passed. Browser layout and physical robot behavior remain unverified.
- Typecheck and lint passed. The default build stalled during compilation, and a temporary Webpack build also failed.
- Restyled the ears as angular robot sensor housings with white shells, orange side panels, vents and illuminated blue lenses. Obstacle detection turns the matching lens and shell gold.

### Free Ride ear placement · 19 December 2026

- Rotated both ears 8° outward around the joystick centre. Kept the sensor labels upright and added clearance above the ears on narrow screens.
- Increased the outward rotation from 8° to 12° per ear, keeping the joystick pivot and labels in place.

### Free Ride avatar feedback · 19 December 2026

- Removed red obstacle and sudden-motion banners. The ears and their live labels identify obstacles. Pit warnings remain visible.
- Added a brief avatar wiggle and a “Sudden motion detected!” thought bubble. Reduced-motion mode keeps the message without the wiggle.
- All 58 tests passed using Node with tsx. Simulated renders covered simultaneous alerts, stale and invalid readings. Browser animation and hardware remain unverified. The production build is still stalled.

### Free Ride mock sudden motion · 19 December 2026

- Removed the pit notification from the Free Ride joystick page and its unused banner styles. Other gameplay views retain their existing pit alerts.
- Replaced the mock pit event with sudden motion from seconds 3 to 6 of each 12-second steering loop. Updated the dev panel description and added a test for the start, end and repeat timing.
- All 59 tests passed. Simulated joystick renders confirmed the thought bubble and wiggle trigger at the expected times and no pit banner. Browser and robot checks remain outstanding.

### Free Ride ear sound waves · 19 December 2026

- Added three blue SVG arcs outside each ear. The matching sensor turns the arcs gold with the ear's bloom and an outward pulse. Reduced-motion mode keeps the gold highlight steady.
- Checked the SVG artwork and simulated left, right, both, clear and stale readings. All 59 tests passed. Browser animation and physical sensors remain unverified.

### Free Ride ear tip alignment · 19 December 2026

- Moved each wave set to the ear tip and angled the arcs along the line from the lens to the tip. Increased clearance below the sensor labels and retained independent golden pulses.
- Inspected a rendered SVG layout sample and checked simulated sensor states. All 59 tests, typecheck and lint passed. Browser layout and live robot behavior remain unverified.

### Centred sensor readings and larger waves · 19 December 2026

- Centred the Front left and Front right boxes side by side above the joystick and enlarged the ear-tip waves by 40%.
- Checked spacing in SVG layout samples at 250px and 360px control widths. All 59 tests, typecheck and lint passed. Browser layout remains unverified.
- Increased the spacing between arc centres from 10 to 12 SVG units and the outer radius from 37 to 42. Added clearance under the labels and rechecked both sample widths.
- Lowered both sensor boxes between the waves by 55% of the ear width and made the boxes slightly narrower to clear the arcs. The joystick and ear positions are unchanged. Checked 250px and 360px SVG layout samples.

### Taller Free Ride avatar scene · 19 December 2026

- Removed the disconnected driving caption while keeping the Offline badge, preview message and connected instructions. Extended the avatar scene down into the caption space and the gap above the sensor boxes.
- Verified the offline render, typecheck, lint and 59 automated tests. Browser layout remains unverified.

### Wide robot ear design · 19 December 2026

- Widened the SVG housings by 60% while retaining their height and pivot. Added flared orange panels, larger round lenses and vents, and turned the wave arcs upward for edge clearance.
- Compared the original and wide SVGs and inspected 250px and 360px layout samples. Simulated readings, all 59 tests, typecheck and lint passed. Full browser layout and physical sensors remain unverified.

### Avatar card corner waves · 19 December 2026

- Moved the three sound-wave arcs from each wide ear to the corresponding upper corner of the avatar scene, leaving the central readings clear. Each corner pulses gold with its sensor and stays steady under reduced motion.
- Verified both wave indicators against simulated left, right, both, clear and stale readings. All 59 tests, typecheck and lint passed. Browser animation and hardware remain unverified.

### Free Ride sensor boxes under waves · 19 December 2026

- Removed the robot ear component and its styles. Placed each front sensor box directly below its matching wave inside the avatar card. Both share one detection state.
- Raised the minimum avatar scene height to 10rem to leave room for the thought bubble. Simulated renders verified wave and label pairing for left, right, both, clear and stale readings. Typecheck, lint and all 59 tests passed. Browser layout and hardware remain unverified.

### Red obstacle indicators · 19 December 2026

- Changed detected obstacle boxes, wave pulses and glow from gold to red. Idle indicators remain blue.
- Simulated sensor states, all 59 tests, typecheck and lint passed. Browser appearance and physical sensors remain unverified.

### Sudden-motion avatar emphasis · 19 December 2026

- Enlarged ELXIE by 25% for the whole sudden-motion indication, including after the wiggle ends. The avatar returns to its usual size when the bubble clears. Reduced-motion mode skips the transition.
- Live-style and mock sensor renders, all 59 tests, typecheck and lint passed. Browser animation and hardware remain unverified.
- Made the previous 125% size the default and applied the sudden-motion increase relative to it (156.25% of the original size). Kept steering travel and the wiggle independent of the artwork size. Rechecked simulated states, all 59 tests, typecheck and lint. Browser fit remains unverified.

### Wider Free Ride road · 19 December 2026

- Widened the road from 56% to 88% of the scene at the bottom and from about 13% to 30% at the horizon. Raised ELXIE by 3% of the scene height.
- All 59 tests, typecheck and lint passed. Browser layout remains unverified.

### Free Ride wind direction · 19 December 2026

- Mirrored the wind streak layer horizontally to reverse its lateral motion during turns. Avatar motion, steering, road and animation timing remain unchanged.
- All 59 tests, typecheck and lint passed. Browser animation remains unverified.

### Following thought cloud · 19 December 2026

- Moved all avatar messages into a white scalloped cloud with trailing dots above ELXIE. The cloud follows the rider, stays upright during turns and wiggles, and rises when ELXIE grows.
- Reserved more vertical room for the cloud by raising the minimum scene height to 14rem, compacting the top readings and limiting avatar width on short screens.
- Simulated motion and status renders, all 59 tests, typecheck and lint passed. Browser layout, animation and hardware remain unverified.
- Enlarged the cloud, increased its text size and raised it above ELXIE with a responsive height limit to protect the readings. Rechecked simulated renders, 59 tests, typecheck and lint. Browser appearance remains unverified.

### Free Ride steering header · 19 December 2026

- Removed the red Stop button and both instances of the release instruction on the joystick page. Preserved inactive status messages, joystick release handling and the stop on exit.
- Verified the rendered controls and ran all 59 tests, including simulated stop and release checks. Typecheck and lint passed. Physical robot behavior remains unverified.
