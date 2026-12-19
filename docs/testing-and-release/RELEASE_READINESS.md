# ELXIE companion app release readiness

**Production release remains on hold.** Use a development preview until the release owner reviews the evidence. The target is an Android-first mobile PWA. Check browsing on iOS separately from Web Bluetooth control.

## Current review

Record the branch, exact candidate SHA, preview URL, date and tester before running the [testing guide](TESTING_GUIDE.md). No current candidate has been signed off here. Track each gate against the same build. The [development plan](../planning/COMPANION_APP_DEVELOPMENT_PLAN.md) defines the features expected at each phase.

## Historical evidence from the mobile modernization audit

These results describe the older branch only. Recheck them on the current candidate.

- Branch: modernization/mobile-pwa. Original main baseline: d862959a97d0f3f8288a3198a5f26e02e0c93fa2.
- Latest functional candidate at this review: 43ac1ff76751823b7cabd06be0f3d41f4e958465.
- Vercel status at review: success. A successful build is not a device test.
- At that review the local clone was blocked by DNS (github.com), so full project dependencies, build, lint, and tests could not be executed in that environment.
- New validation and prior joystick tests ran in isolated Node 22.16.0: 6/6 passed. Validation source and test Git blob hashes matched repository; import extension adapted locally for native TypeScript stripping only. Earlier isolated tests: four SW checks and 13 route assertions; 21 text and four outline contrast pairs. These are not full browser or integration tests.
- Automated workflow runs npm ci, npm test, npm run typecheck and npm run lint without requesting deployment credentials. Production build requires project configuration, verified separately via Vercel preview. Do not treat an unexecuted workflow as passed.

## Release gates
| ID | Gate | Status | Evidence required |
|---|---|---|---|
| R1 | Dependency installation, unit tests, lint and typecheck | Pending | Green runs for candidate SHA; resolve baseline failures explicitly |
| R2 | Production-equivalent preview | Pending | Successful deployment with configured auth/database |
| R3 | BLE stop ordering and failsafe | BLOCKER | Firmware owner review; saturated shared queue, stop ordering, no stale movement, link-loss watchdog verified |
| R4 | Account isolation and offline progress | BLOCKER | Per-account cache migration policy, switching/reload/multi-tab, stale in-flight results, server persistence failure UX |
| R5 | Mobile responsive UI and accessibility | Pending | Screenshots and interaction results for matrix below |
| R6 | PWA installation and updates | Pending | Fresh install, old worker migration, offline fallback, resume/reconnect |
| R7 | Game and robot parity | Pending | Check mission previews, Free Ride, BLE and Blocks. Verify robot-reported progress and Licence gates when included in the candidate. Retest legacy routes while available. |
| R8 | Performance | Pending | Same-device before/after metrics; no assumed 60fps |
| R9 | Child-facing privacy and product review | Pending | Data collection, account handling, parental guidance, trust design, product-owner approval |

## Repeatable device matrix
Record build SHA, browser version, OS, device, viewport, network, tester, expected/observed behavior, pass/fail and screenshot or log. Test at 320x568, 360x640, 375x667, 390x844, 412x915, 430x932, 480x800 CSS px. Include Android Chrome browser and installed PWA, portrait and landscape where applicable, small-height, keyboard, zoom, reduced motion, screen reader, and unsupported iOS browser. Never drive if connection or handshake is not ready. Hardware tests in a controlled clear area with an accessible physical stop and adult supervision; confirm firmware failsafe independently.

### Companion app checks

- **Parent and family** — Verify Welcome, verification redirects, same-tab refresh, fresh sessions, two distinct child cards, picker restoration, Settings hold and relock. Confirm that server access stays scoped to the parent.
- **Robot link** — Exercise Connect later, simulator registration, physical pairing, replacement, disconnect and reconnect. Check missing, zero and low battery readings. Record hardware and simulated evidence separately.
- **Adventure and Journal** — Check all [22 previews](../gameplay/ADVENTURE_MISSIONS.md) from the map and stamps. Confirm that preview visits award no stars. For a progress-enabled build, test duplicate events, offline replay, card changes, reset recovery and robot-confirmed milestones.
- **Programs** — Check workspace restore, editor exit and explicit execution. Verify that upload alone never starts a program. Record which unlock policy the candidate implements.
- **Release scope** — Mark planned features as unavailable with their target phase. A missing feature required by the selected phase blocks that release.

### Cross-cutting and legacy checks
- UI: sign-in/up verification and errors, home and pet dialog, progress, settings/avatar/sign-out, firmware desktop guidance, Playground/each hub/training/level list, locked and completed level, challenge/result/replay/next/back, light wheel, free ride, driving overlays, safe areas, no horizontal overflow, 48px primary touch targets, keyboard/focus/reduced motion.
- BLE: chooser cancel/reject, handshake failure, unexpected disconnect, reconnect, control owner changes, active joystick release/cancel/second finger/blur/visibility/pagehide/unmount/disable, rapid direction changes, steering pad release, queue saturation, pending writes across disconnect; physical stop deadline and watchdog evidence required.
- Games: Colour Quest region mapping; Echo Memory sequences and actions; Reflex Dash signals and response timing; Driving Pro objectives and steering; Direction Invert remapping and warnings. Compare firmware messages, event ordering, results and score/unlock with baseline. Blockly smoke only: existing route, iframe/VM connection and one known safe test program; no integration rewrite.
- Privacy: account A -> sign out/switch -> account B -> reload and multiple tabs; verify trust and progress never cross accounts, stale response cannot populate a new user's storage, no authenticated response in CacheStorage, legacy cache purged after update activation. Verify database unavailable and rejected writes show honest local/remote status; retry policy remains to be implemented.
- PWA: install from browser, standalone viewport, cold/warm startup, offline generic page, return online, new service worker waits while active session is open, activate after all controlled windows close, verify old unsafe cache removed. No full offline gameplay promise.
- Performance: compare baseline/candidate same device and conditions; cold/warm startup, JS/asset bytes, LCP, INP, React commits per fixed telemetry stream, frames/long tasks, input-to-GATT write/ack latency p50/p95, queue depth, sustained memory. Targets: p75 INP <=200ms, p75 LCP <=2.5s, 60fps on representative hardware; BLE safety latency threshold requires firmware agreement. Lab measurements do not establish real-user percentiles.

## Risks carried forward for revalidation

The last audit identified the following risks. Record current evidence before closing each item.
1. The previous shared BLE transport queue discarded oldest app writes on overflow, including potentially stop and correlated requests. VM traffic is serialized on the same queue. Establish explicit command classification, preserve discrete game/VM ordering, prevent stale RC motion after stop, test backpressure and firmware watchdog before release. Do not alter Blockly without a separately approved integration plan.
2. The earlier local progress/trust keys lacked account separation. Existing sign-out clears cache but does not prove isolation across account switching, concurrent tabs or in-flight responses. Avoid automatically attributing historical unowned local progress to a new account; decide migration policy with owner. Remote failures can still leave locally saved results without a retry mechanism or visible sync state.
3. Attach browser, device, firmware and measured performance evidence for this candidate. Authentication configuration, desktop firmware iframe behavior and physical safety are unverified.
4. Remove or explicitly restrict the unlinked authenticated design-system gallery before production. Review actual child privacy policy and any parent/profile features separately. No new child data collection introduced by this modernization.
5. Link full candidate lint, typecheck and test results. Do not suppress baseline lint problems or infer passing checks from Vercel alone.

## Deployment and rollback
- Keep the existing production main deployment unchanged. Test candidate on preview with test accounts and controlled hardware.
- Record approved commit, CI run and device-test evidence; only merge/promote after owner approval and all blockers resolved.
- If post-release failure occurs, stop robot use, roll back application deployment to the last verified production version; close app windows to allow SW update activation. Re-test auth, offline/cache migration, game progress and physical motion before resuming. Rollback of application does not automatically undo cache changes or database writes. Never promote a build simply because it compiles.

## Developer tooling exclusion

Check the production build after completing setup. Visit all four tabs and confirm that the DEV launcher and dialog are absent. Review any new developer feature for accidental production access or changes to robot or account state.
