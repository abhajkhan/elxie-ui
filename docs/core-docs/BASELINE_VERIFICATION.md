# ELXIE baseline verification

Initial verification: 2026-12-16 (Asia/Kolkata) in `/home/abhajkhan/Code/elxtronLabWorkspace/elxie`.

**Follow-up 2026-12-17: the executable baseline checks now pass, including zero UI lint warnings.** See remediation results below. The original results are retained as historical evidence.

**Result: baseline is partially passing; outstanding failures prevent an all-green baseline.** No source fixes, dependency upgrades, hardware flashing, deployment, commits or pushes were performed. Build/test outputs were generated; both repository working trees retained their initial status.

## Git baseline

| Repository | Branch / commit | Initial and final status | Remotes (fetch and push) |
| --- | --- | --- | --- |
| `elxie-firmware` | `main` / `d6691f912ea0d3b9cb0d0daf57917f49ed2ff22e` | No tracked changes; pre-existing untracked `firmware/robot/.gitignore` | `elxtron`: `git@github.com:ElxtronLabs/Elxie_Firmware.git` |
| `elxie-ui` | `UI_prototype` / `434e7ba3c3ef34bf0d8b7cb6f512c9a4531de4fe` | Clean | `origin`: `git@github.com:abhajkhan/elxie-ui.git` |

Both resolve to independent Git roots. Firmware has no configured upstream; UI tracks `origin/UI_prototype` with no locally reported divergence. Remote reachability/current server state was **untested**: no fetch or push was performed.

## Executed checks

Commands below use the workspace root unless another directory is specified. PASS means exit 0; FAIL means the check failed; UNTESTED means the intended behavior could not be exercised.

| Status | Check / command | Actual result |
| --- | --- | --- |
| PASS | `/home/abhajkhan/.platformio/penv/bin/pio run -d elxie-firmware/firmware/robot` | `esp32s3_dev`, Espressif32 6.13.0 / Arduino 2.0.17. RAM 90,748/327,680 bytes; flash 1,559,125/3,145,728 bytes. |
| PASS | `/home/abhajkhan/.platformio/penv/bin/pio run -d elxie-firmware/firmware/remote` | `d1_mini`, Espressif8266 4.2.1 / Arduino 3.1.2. RAM 29,876/81,920 bytes; flash 284,671/1,044,464 bytes. |
| PASS | UI: `npm run typecheck` | `next typegen && tsc --noEmit` completed. |
| FAIL | UI: `npm run lint` | 15 errors, 13 warnings. Twelve `react-hooks/set-state-in-effect` errors across challenges/settings, JoystickController, DirectionInvertChallengePage, ReflexDashChallengePage and useProgressSummaries; three `no-require-imports` errors in `scripts/generate-brand-icons.cjs`. |
| PASS | UI: `npm run build` | Icon prebuild, Turbopack compilation, TypeScript, page collection and all 20 static pages completed. Used existing local `.env`. |
| PASS | UI: `npm test` | 35 tests passed, 7 suites, zero failures/skips. Covers adventures, RobotLink, family, Colour Quest, design tokens, service worker, shell routes, joystick math and progress validation. |
| PASS | Blocks: `bash tests/run_tests.sh` | Ten golden traces and all eleven reported validator cases passed, with address/undefined sanitizers. Ran an unchanged copy of `blocks/` in `/tmp/elxie-baseline-verification/blocks` because the runner regenerates artifacts. |
| PASS | Firmware: `bash firmware/robot/test_host/cards/run.sh` | Card program validation, reader and coding flow passed with sanitizers. |
| PASS | Blocks: `node tests/studio/test_assembler.js` | JS/Python byte parity passed for ten vectors and five demos. |
| FAIL | Blocks: `bash tests/host_compile/check.sh` | Attempted 18 translation units; `services/face.cpp` fails at lines 63, 136 and 145 because host `strlcpy` is undeclared. Also searches missing `blocks/../testbench/main`; actual testbench is `firmware/testbench/robot/main`. Testbench coverage is therefore incomplete. |
| UNTESTED | Blocks: `node tests/studio/test_compiler.js` | Attempt exited 1 before assertions: `MODULE_NOT_FOUND: blockly`. Vendored browser files exist, but the Node package is unavailable. No dependencies installed. |

Initial sandbox attempts blocked PlatformIO cache locks, tsx IPC, Python subprocess spawning and LeakSanitizer; those checks passed after execution outside the sandbox. The sandboxed UI build stalled at optimization and was interrupted (exit 130); the subsequent unrestricted production build passed. These environmental failures are separate from source/check failures above. Firmware builds used existing caches, not clean rebuilds.

Environment: Node 20.20.2, npm 10.8.2, Python 3.10.12, GCC/G++ 11.4.0. Full command logs are local temporary evidence under `/tmp/elxie-baseline-verification/` (not committed).

## Separation, dependencies and Blocks artifacts

- **PASS:** UI `npm ls --depth=0` exits 0; declared direct dependencies are installed. Lockfile v3 direct dependency metadata matches `package.json`. It reports extraneous packages, including framer-motion/motion packages and WASM support packages; none were removed. A clean install from the lockfile remains **untested**.
- **PASS:** Loaded `blocks/tools/gen_opcodes.py` without writing source and compared generator output: canonical C++ header, protocol TypeScript constants and studio `js/spec.gen.js` all match. The generator also ran successfully in the temporary VM-test copy.
- **PASS:** All five robot VM copies (`vm.cpp`, `vm.h`, `program.cpp`, `program.h`, `opcodes_gen.h`) match canonical Blocks files byte-for-byte.
- **PASS:** All 24 shared studio files match `elxie-ui/public/elxie-blocks` byte-for-byte (four JS files plus vendor tree). All ten local index HTML asset references resolve in each editor copy.
- **FAIL:** `node elxie-firmware/tools/sync-blocks-editor.mjs --check` exits 1 and reports 24 differences because its destination is still `elxie-firmware/app/public/elxie-blocks`, which does not exist. The actual sibling UI copy is current; the synchronization workflow is broken. Its comment also advertises nonexistent UI script `npm run sync:blocks`.
- **GAP:** Opcode generation writes only within `blocks/`; it does not update the robot VM header or sibling UI. Current copies match, but subsequent synchronization is not automated by this generator.
- **PASS (static inspection):** Factory PowerShell scripts resolve the repository root three levels above `tools/factory/scripts` and point to existing robot, remote and testbench project directories. Windows execution remains **untested**. Broken legacy host-test path is recorded above.

## Agent instructions

- **OUTDATED:** `elxie-firmware/blocks/AGENTS.md` presents an older TypeScript/React/Zustand workspace as current. It refers to recursive pnpm tests, but no Blocks package manifests or pnpm workspace exist. The actual studio is browser JavaScript. Its mandatory host compile command currently fails and misses the moved testbench. Its generator instructions omit the robot and independent UI copies. Its paths otherwise remain relative to `blocks/`.
- **PASS (existing references):** UI `AGENTS.md` points to installed Next.js documentation and agent-file generation code; both paths exist. Its upgrade guidance explicitly respects user instructions declining upgrades. UI `CLAUDE.md` only includes `@AGENTS.md`, which resolves.
- **GAP:** No workspace-root or firmware-root `AGENTS.md`/`CLAUDE.md`, or Blocks `CLAUDE.md`, was found. Existing UI rules are framework guidance, not cross-repository development instructions. Files were left unchanged.

## Git exclusions and secrets

- **PASS:** Tracked-path inspection found no tracked `node_modules`, `.pio`, `.next`, build/cache/coverage directories, environment files, private-key filenames, logs or temporary files. Existing robot/remote `.pio`, Blocks test builds, card host builds and firmware factory logs are ignored. UI dependencies, `.next`, build output, environment variants, TypeScript cache and generated icons are ignored. UI `.env` exists locally and is ignored/untracked; its values were not printed.
- **FAIL:** Firmware ignore rules do not exclude `.env`, `.env.local`, `firmware/remote/.env`, `secrets.json`, `private.key`, generic `*.tmp` or `*.log`. UI also does not exclude arbitrary `secrets.json`, `private.key`, `*.tmp` or `*.log` (named package-manager debug logs are excluded). These probe paths were checked with `git check-ignore --no-index`; no probe files were created. Protection is incomplete despite the current absence of tracked files with these names.
- **CORRECTED 2026-12-17:** The original scan flagged `elxie-ui/lib/mongodb.ts:11`. Direct review confirms literal placeholder credentials and an `example.mongodb.net` host, not evidence of a leaked secret. No connection was attempted and no credential rotation is indicated by this finding. No matches were found for the checked private-key, AWS access-key, GitHub-token or live Stripe-key patterns. This was not an exhaustive secret/history scan.

## Untested scope

Hardware behavior, BLE/ESP-NOW pairing, motor safety, physical testbenches, browser end-to-end flows, authenticated API/database integration, deployment and remote access were not exercised. Native ESP-IDF and WASM builds were not run (`idf.py` and `emcc` are unavailable on PATH). No runnable pnpm/Vitest/Playwright workspace was found in Blocks. No fixes were made during the initial verification; subsequent authorized fixes are recorded below.

## Remediation and verification — 2026-12-17

Fixed the baseline failures without upgrading existing dependencies or changing firmware VM behavior:

- UI progress readers now subscribe to local storage with stable server snapshots rather than copying storage into state in effects. Game screens update accumulated firmware messages only when inputs change, derive running mode from the session, and reset Inverted Drive state by level. Removed duplicate/unscoped objective handling and unused state/imports/catch bindings. Joystick disable still releases capture and sends its release callback immediately, while cancelling queued movement.
- Converted the icon build script to ESM; ESLint excludes third-party vendored Blockly assets. Shared compiler cleanup was made in firmware and synchronized to UI.
- Corrected the host testbench path and added the missing ESP-IDF `strlcpy` declaration to compile-only host stubs. Missing source directories now fail the runner rather than silently reducing coverage.
- Added a Blocks test package/lockfile with pinned test-only `jsdom@29.1.1` (Node 20.19+), so compiler tests execute the exact vendored Blockly with DOM support. No UI dependency versions changed.
- Fixed editor synchronization to use the sibling independent UI, with `--ui-dir` for other checkout locations and validation before writing. Opcode generation now updates the integrated robot header when present and supports read-only `--check`.
- Updated existing agent instructions and Blocks setup documentation. Both repositories now ignore the missing environment, key, secret and scratch-file patterns; `.env.example` remains available for safe templates. The pre-existing untracked robot `.gitignore` was left unchanged.

| Status | Final verification | Result |
| --- | --- | --- |
| PASS | UI `npm run lint` | Zero errors and zero warnings. |
| PASS | UI `npm run typecheck` | Route types and TypeScript pass. |
| PASS | UI `npm test` | 37 tests, zero failures/skips; includes new storage notification/unsubscribe and server-rendering regressions. |
| PASS | UI `npm run build` | Production build, icon generation, TypeScript and all 20 static pages complete. |
| PASS | Blocks `npm test` | Ten VM golden traces, eleven validator cases, fifteen assembler parity cases, six compiler workspaces plus no-hat rejection, and all 19 host compilation units pass. |
| PASS | Blocks `npm ci --ignore-scripts --no-audit --no-fund` | Clean lockfile install succeeds on Node 20.20.2 without engine warnings. |
| PASS | Robot and remote PlatformIO builds | Both commands listed above succeed; memory usage unchanged from initial verification. |
| PASS | Card host tests | Program validation, reader and coding flow pass with sanitizers. |
| PASS | Generator and editor synchronization | Current-tree checks pass. Temporary fixtures verify stale detection, no writes in check mode, robot-header regeneration, editor copying, preservation of UI-owned HTML, and rejection of missing UI paths/unknown flags. |
| PASS | Joystick DOM smoke check | Disable releases once, cancels pending movement, restores neutral state on re-enable, and releases on blur/unmount. Local simulated DOM only; no hardware commands. |
| PASS | Git hygiene | Ignore probes pass in both repositories, `.env.example` is not ignored, and `git diff --check` passes. Changes remain uncommitted. |

The compiler fixture deliberately includes an orphan block and reports one expected diagnostic warning; all compiler assertions pass. Logs and the temporary joystick smoke harness are in `/tmp/elxie-baseline-fixes/`. The original hardware/integration exclusions still apply. Existing extraneous UI packages were not removed; clean UI installation and exhaustive secret/history scanning remain untested. Nothing was flashed, deployed, committed or pushed.
