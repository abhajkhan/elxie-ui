# Companion app testing guide

## Local checks

Run from the repository root with the project dependencies installed. Use a development Clerk instance, a separate test MongoDB database and synthetic profiles. Check the connection selected by [the database helper](../../lib/mongodb.ts) before saving profiles. Keep credentials out of logs and screenshots.

| Command | What to check |
| --- | --- |
| `npm ci` | Install the locked dependencies in a fresh checkout. |
| `npm test` | Check mission IDs, robot profiles, family validation, login, shell behavior, progress, joystick math and service worker behavior. |
| `npm run typecheck` | Generate Next route types and check TypeScript. |
| `npm run lint` | Review ESLint errors and warnings. |
| `npm run build` | Confirm a production build with the intended test configuration. |
| `npm run dev` | Open the printed local URL for interactive checks. |

The dev and build scripts regenerate brand icons. Check the working tree before including asset changes. For quick catalogue feedback, run `node --import tsx --test data/adventures.test.ts`.

Use Node 24 for the full suite: its tests use `Promise.withResolvers` and a mockable browser navigator. Validate the canonical firmware fixtures with `node contracts/tools/check-fixtures.mjs` from `elxie-firmware/`; the UI consumes the packaged contract, currently `0.3.0`.

## Product BLE diagnostics

Product BLE accepts only the firmware-owned namespaced `name`/`data` protocol. An unanswered or incompatible `device.hello` disconnects without legacy fallback. The connection dialog and family setup show actionable connection errors; Free Ride shows control and feedback errors. A P3-capable device stops before protected state until device claim/session authorization is implemented.

Console entries prefixed `[ELXIE BLE]` show connection, handshake and disconnect outcomes. Development builds also log request operation/ID, response duration and error code, plus rejected frames. Set `NEXT_PUBLIC_ELXIE_BLE_DEBUG=true` before building to enable those debug entries in a diagnostic build. Logs exclude product payloads, child names, profile identities and control-session tokens; high-rate streams are not logged. Binary Blocks keeps its existing separate behavior.

Verify chooser cancellation, denied permission, unavailable product service, hello timeout, version mismatch, malformed replies, request timeout, write failure and link loss with test doubles first. On an authorized hardware test, confirm the displayed error and corresponding diagnostic code, then reconnect explicitly; connection must never acquire control or resume movement.

## Simulator walkthrough

1. Sign in as a new test parent with no profiles. Select **Let’s start** and **Use robot simulator** on the connection screen.
2. Save a synthetic nickname and an Owl or Turtle card. Verify the picker shows the saved name and that Home opens for the chosen child.
3. Add a second profile using the remaining card. Switch between them. Confirm that the Journal name and avatar follow the selection.
4. Reload in the same tab. Inspect profile restoration and distinguish the app selection from the robot’s active card. Use the [robot tests](../../lib/robot/RobotLink.test.ts) for repeatable registration and restart checks.
5. Sign out and repeat with a different test parent. Check that family details and cached progress do not cross accounts. Record any leakage as a blocker.

The [simulator](../../lib/robot/sim/SimRobot.ts) stores simulated card state in browser storage by parent. [Family setup](../../components/FamilySetup.tsx) still uses the [children API](../../app/api/children/route.ts). Selecting the simulator does not ensure database isolation. The full Test mode and mission event controls in the roadmap are planned work.

## Manual regression checks

| Area | Action and expected result |
| --- | --- |
| Authentication | Visit Home signed out. Verify Welcome, sign-in, signup, verification and recovery. Compare same-tab refresh with a new tab. Check the previous tab after sign-out. |
| Parent controls | Release the Home lock early, then hold for 1.5 seconds. Only the full hold opens Settings. Leave and revisit the firmware URL directly. It should return Home while locked. |
| Adventure | Count 4, 6, 5 and 7 stops. Open each chapter’s last mission and return to Adventure. Verify the four [milestones](../gameplay/ADVENTURE_MISSIONS.md). |
| Journal | Open a stamp and compare its mission ID with the map. Visiting a preview leaves stars unchanged. |
| Programs | Start a workspace using a test browser profile, edit it and exit. Check the return to Programs and reopen the saved workspace. Keep the robot disconnected for this check. |
| Layout | Check 320px through 480px, keyboard open, zoom, reduced motion and screen reader navigation. Look for clipped controls, obscured labels and unexpected horizontal scrolling. |
| PWA | Install on Android, relaunch, go offline and reconnect. Check updates across open tabs and inspect caches for private responses. |

## Evidence and hardware

The [release checklist](RELEASE_READINESS.md) covers physical Bluetooth behavior, account isolation, performance and rollback. Simulator checks cannot establish stop timing or hardware reliability. Record a separate result for each environment. Use the [daily log](../logs/) to link evidence and open defects.

| Commit | Device, OS, browser | Mode and viewport | Steps | Expected | Observed | Result and evidence |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

## Login greeting

1. Complete signup with a test parent. Verify the greeting appears once after verification and clears to setup. Sign out and sign in with an existing account. Expect the same greeting before continuing to the account’s destination.
2. Confirm ELXIE starts offscreen below the viewport, jumps to the center and waves beside the face. Check the thought bubble on a small phone and in landscape.
3. Test automatic dismissal after 3.6 seconds, tap to skip and Escape on separate logins. The tap should leave underlying controls untouched.
4. With a returning profile and a disconnected robot, let Home load during the greeting. Check that only the greeting has focus. The pending Connect ELXIE dialog should appear after timeout or skip. If the robot connects before dismissal, no prompt should appear.
5. Refresh in the same approved tab and switch between Adventure and Home. Neither should replay the greeting. With reduced motion enabled, expect a still greeting.

## Developer controls

Run `npm run dev`. Confirm that the DEV button appears only after the Home dashboard loads. Open it on Home, Adventure, Programs and Journal. Choose **Play greeting** for the 3.6-second login animation or **Play at ½ speed** for a 7.2-second preview. Verify that the jump, wave, bubble and fade slow down together. Tap or press Escape to skip, or wait for dismissal. Each preview should return to the panel so you can replay it without signing out. Reduced motion still applies. Close it with the button or Escape and verify that the current page stays in place. Check that the launcher is absent in production.
