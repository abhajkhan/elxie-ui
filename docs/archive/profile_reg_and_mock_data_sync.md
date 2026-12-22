# Card registration and mock data sync

## UI implementation on `ui-redesign`

- Reviewed the onboarding, BLE profile capability and Milestone 1 ownership and sync requirements. The available firmware checkout is `../Elxie_Firmware` on `feat/profile-storage`. Its product contract does not yet define card linking or sync operations. The workspace-level `../AGENTS.md` and `../docs/` paths were absent, so the UI repository’s `docs/core-docs/` copies were used.

- Updated onboarding to save the chosen Owl or Turtle card slot as pending, show the saved child immediately, and provide a path to connect the family robot. Home now queries the existing legacy profile list without registering cards, checks both card ID and slot, and keeps the selected app child separate from the reported active robot child. An unknown active card no longer resolves to the first child.

- Replaced the account-backed simulator shortcut with a development-only Settings panel. The panel pulls Maya and Arun from a browser mock robot in two pages, validates transfer identity and decimal revisions, and stores the full snapshot and cursor in one IndexedDB transaction before acknowledging local receipt. It supports a simulated disconnect and a subsequent robot-side change to Maya’s stars. Fixture data uses dedicated browser storage and has no family API, cloud upload, Journal or Bluetooth connection.

## Verification

- Typecheck, lint and all 52 tests pass. Added tests for exact large revisions, repeat pulls, interruption, mismatched pages and withholding acknowledgement until local storage succeeds.
- Headless Chromium exercised the mock panel in isolation with real IndexedDB. It verified both seed profiles, an interrupted pull preserving the saved snapshot, Maya’s updated result, rejection of an older revision and reopening the panel from cache.
- The default Turbopack build hit Google Fonts connection errors in the sandbox and a worker-port permission error on retry. The production Webpack build passed. Its client and server bundles omit the mock panel and fixture identifiers.
- Physical card insertion, firmware-backed linking, authenticated end-to-end onboarding and Bluetooth fixture sync remain unverified. Real integration requires the firmware-owned card link and fixture sync contract and a robot build that implements it.

## Firmware handoff

- Sent an implementation brief for `feat/profile-storage` at `4ffcab4`. It defines a dedicated flash-backed Bluetooth fixture as the first integration step and identifies the existing registration, switching and sync code to reuse. The physical registration work depends on an approved card pattern map, authorized parent/device setup, backend confirmation and a stable mapping from app child IDs to firmware profile IDs.
- Grouped the UI work into separate card onboarding and mock profile sync commits.

## Firmware fixture integration

- Verified that the remote firmware branch `feat/profile-storage` points to `c77ba39`. Pinned its sample request and response frames in the UI repo and compared them byte for byte with the firmware commit.
- Added a development-only Bluetooth panel in Settings alongside the browser mock. It connects to `ELXIE Sync Fixture`, requires the `sync.fixture.v1` capability, reads both pages, commits a separate IndexedDB snapshot, and verifies the robot’s acknowledgement. It also provides a deterministic disconnect after the first page for the lab procedure.
- No approved lab board was available. Exercised the UI with simulated Web Bluetooth GATT in Chromium using the firmware transcript and real IndexedDB. Verified fragmented notifications, both profiles, disconnect after page zero, retention of the last saved snapshot, reconnect, cache separation and the update from Maya 1 to 2 stars while Arun remained at 3.
- The firmware fixture host suite passed. UI typecheck, lint and all 54 tests passed. The default Turbopack build hit a worker-port permission error. The production Webpack build passed and excludes both fixture panels.
- Phone-to-robot radio behavior, USB command delivery and physical flash persistence remain unverified. The automated protocol replay runs with `npm test` without hardware. The Chromium UI and IndexedDB check ran separately.

## Regular ELXIE Bluetooth connection

- Diagnosed the missing connection changes from `feature/free-ride-ble-contract`. The regular ELXIE flow on `ui-redesign` sent the legacy `hello` envelope while firmware on `integration/profile-adventures` at `0a6a4d8` expected `device.hello`.
- Ported the branch’s product envelope validator and pinned Free Ride 0.2.0 schema. Verified the schema matches the current firmware checkout byte for byte. The main connection now negotiates the product handshake, reads the robot state, subscribes to battery status, and treats the transitional identity request as optional. Older firmware can still connect through the legacy handshake if the product probe receives no answer.
- Connection leaves motion ownership with the robot. The existing legacy drive and feedback actions are unavailable on product firmware through this UI. The development Bluetooth fixture still has its own connection and uses its published fixture messages.
- UI typecheck, lint and all 58 tests passed. The default Turbopack build hit the worker-port restriction and the Webpack build passed. Regression tests cover current and legacy handshake, missing identity, incompatible versions, and connection without motion commands. A physical reconnect through Chrome remains unverified.

## Free Ride sonar design

- Ported the final Free Ride visuals from `feature/free-ride-ble-contract` at `c6ab630` into `ui-redesign`. The restored design places the animated sonar arcs and matching obstacle labels around centered readings. It also brings back the wider road, larger moving avatar, following thought cloud, and sudden-motion wiggle and growth.
- Ported the offline mock sensor sequence so the existing developer controls can demonstrate the new visuals. Connected robots use available live readings. The existing BLE handshake and hardware control rules continue to apply. Kept the legacy pit warning in the thought cloud.
- Typecheck, lint and all 59 tests passed. A Chromium test at 390 px verified offline placeholders, the sensor and readings layout, red pulses on the corresponding side, and the mock sudden-motion cloud. The default Turbopack build hit the worker-port restriction. The Webpack production build passed. Physical sensor behavior remains unverified.

## Free Ride control handover

- Ported the app joystick and remote handover prompts from `feature/free-ride-ble-contract` into the current `ui-redesign` Free Ride page and app shell. Entry requires confirmation. Back stops and pauses the joystick before asking to hand control back. Staying requires a fresh gesture. When the remote is unavailable, the prompt offers to release app control and return ELXIE to idle.
- Integrated the firmware-contract Free Ride session into the existing Bluetooth client. It maintains the firmware lease and valid sensor readings, preserves the legacy handshake fallback and separate fixture connection, and drops obsolete queued drive writes before giving priority to stop requests. The sonar UI uses live front sensor readings during an active app-control session.
- Preserved the feature branch's development opt-in. Set `NEXT_PUBLIC_ELXIE_FREE_RIDE=true` locally to test with a compatible robot, then restart the development server. No local environment values were changed.
- Typecheck, lint and all 68 tests passed. Headless Chromium with simulated GATT verified no motion before confirmation, stop before the Back prompt, staying, handoff to a connected remote and release with the remote absent. The production Webpack build passed. Turbopack hit the worker-port restriction. The integration has no unresolved Git conflicts. Hardware handoff and stop timing remain unverified.

## Home robot card cleanup

- Removed the Owl or Turtle card connection box from the Home robot card. The robot card’s Bluetooth icon still opens the shared connection dialog, and supported connected robots still show their card status.
- Moved the existing family robot setup action to the profile picker so families that skipped setup can still reach it. Back returns to the profile picker for existing families.
- Typecheck, lint and all 68 tests passed. Headless Chromium verified that the Home prompt is gone, the Bluetooth icon opens the connection dialog, and the family robot setup flow opens and returns correctly.
- The production Webpack build passed. Turbopack hit the worker-port restriction.

## Free Ride joystick snap-back

- Fixed a connected Free Ride drag that lost pointer capture when it crossed the centre. The old path used the same stop and remount routine for a neutral stick sample as it used for releasing the stick. A held drag now sends a sequenced neutral frame before steering in the new direction. Release, handover and firmware stop events keep their existing reset behavior. Lifting at centre still sends an explicit stop when a neutral write is pending.
- Restored the Free Ride branch’s single characteristic write for each product frame so steering refresh does not wait for separate 20-byte app writes. The cardless fixture keeps its own framing and transport settings.
- Chromium verified held input refresh with simulated Bluetooth write latency, centre crossing without replacing the joystick, opposite steering, release and handover. All 70 tests, typecheck, lint and the Webpack production build passed. The default Turbopack build hit the worker-port restriction. The fix still needs a retry on the connected robot.
