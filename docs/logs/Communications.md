# Communications

## 2026-12-18

- Reviewed firmware Free Ride 0.2.0, its schema and both fixture sets against the UI connection and joystick paths. The firmware contract supersedes the older remote arbitration text in docs/core-docs for this integration.
- Copied the firmware schema and test fixtures into lib/ble/contract for standalone validation and regression tests. Refresh all three together from Elxie_Firmware/contracts when the contract changes.
- Added schema-driven direction, envelope, field and operation-specific response checks. Bounded newline framing handles split UTF-8 and drops oversized lines. The shared GATT queue prioritizes stop and checks write eligibility immediately before transmission.
- Added hello, capability checks, state refresh, subscriptions, event handling, battery expiry and sensor freshness. Added confirmed control acquisition and release, sequenced drive refresh, neutral keepalive, stop, feedback, disconnect cleanup and state recovery without replay.
- Integrated product messages with ProtocolClient and BleContext, retaining the Blocks channel and optional legacy device identity. Disabled removed legacy game commands. Physical acquisition requires a development build, NEXT_PUBLIC_ELXIE_FREE_RIDE=true and parent confirmation. Production keeps monitoring and universal stop.
- Connected the companion Free Ride panel to live owner, sensor validity, heading, distance, obstacle and motion state. Added confirmed handoff and stop controls, two-axis steering, screen-exit cancellation and separation of preview readings from BLE.
- Added the firmware fixture suite and simulated transport tests to npm test for handshake, gating, lifecycle, stale telemetry, frame limits, timeouts and late responses.
- Coalesced colour wheel updates, limited honk requests in flight and rescheduled neutral keepalives after robot-reported stops. Adjusted fixture tests to reject valid JSON arrays separately from malformed JSON.
- Added a Web Bluetooth integration test with simulated GATT characteristics, fragmented notifications, device identity and link loss.

### Verification and limits

- npm run typecheck, npm run lint, npm test (56 passing) and npm run build (20 static pages) passed. Tests required local IPC access and the build completed outside the sandbox after the sandboxed compile stalled.
- To opt in, set `NEXT_PUBLIC_ELXIE_FREE_RIDE=true` in .env.local and restart npm run dev. Use a secure Web Bluetooth context, connect to ELXIE, then open Free Ride and select Take control. Confirmation is a UI prompt only. Device authentication and progress synchronization await P3 contracts.
- Sensor readings expire after 600 ms including reported sample age. Status expires after 3 seconds. These display thresholds allow three nominal periods. Exit stops refresh and sends stop, leaving the robot to expire the session. Use Release control for confirmed immediate handoff.
- No physical robot, Android browser, MTU, remote handoff, lease timing or braking distance was tested. No firmware changes, flash or deployment.

### Local Git history

Created `feature/free-ride-ble-contract` from `ui-redesign` at `8304f9e`. The branch contains the BLE contract and session implementation (`400f2df`), UI integration (`aa92496`) and regression tests (`bc667a4`). Local environment settings remain ignored. No push was performed.

### Joystick ownership prompts

- Changed control confirmation to name the intended owner explicitly. A stale confirmation cannot accidentally acquire control after a handoff or release a newer grant when the user intended to acquire. Updated the session tests for both directions.
- Replaced the panel ownership buttons with a Free Ride entry dialog and a Back confirmation. Stop remains available. Back stops motion before the decision. Staying preserves app ownership and requires fresh joystick input. The shared shell handles in-app browser Back and tab exits. Hiding the page still ends refresh and lets the firmware expire the session.
- Added tests for stopping held input on Back, neutral refresh while deciding, resuming only on a new gesture, confirmed release and navigation during a pending grant.
- Verification passed for typecheck, lint, 58 tests and production build. An isolated headless Chromium check exercised entry dismissal, acquisition, Back, staying, a simulated route change, returning and confirmed release with firmware fixture replies. Real device behaviour and native Android Back remain untested.

### New parent registration

- Removed “Use robot simulator” from the first robot connection step for parents without child profiles. Kept “Find ELXIE” and “Connect later” and preserved the existing-family flow.
- Typecheck, lint, all 58 tests and the production build passed after the registration change.

### Follow-up commits

Recorded the joystick prompts and session tests in `dd0bc2d` and the registration change in `c8a267a` on `feature/free-ride-ble-contract`.
