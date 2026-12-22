# ELXIE UI repository — agent instructions

Independent Next.js repository paired with sibling `../elxie-firmware/`.

## Target folder map (place new code here)

- Routes, layouts, and API handlers: `app/` (keep route-specific CSS co-located)
- Feature slices: `features/{bluetooth,controls,auth-family,ride,adventure,home}/`
- Design-system primitives: `components/ui/`
- BLE transport & protocol: `lib/ble/{constants.ts,deviceState.ts,diagnostics.ts,errors.ts,freeRide.ts,lineReader.ts,product.ts,productChannel.ts,protocolClient.ts,transport.ts}`
- Robot client, sim & mock sync: `lib/robot/{RobotLink.ts,BleRobotLink.ts,sim/,mockSync/}`
- Pure domain logic & shared hooks: `lib/domain/`, `lib/hooks/`
- Global/shared stylesheets: `styles/`
- Active types & contracts: `types/protocol.ts`, `types/robot.ts`, `contracts/` (packaged from firmware; do not hand-edit generated tarballs)
- Generated/synced (do NOT edit directly): `public/elxie-blocks/` (sync via `../elxie-firmware/tools/sync-blocks-editor.mjs`)
- Docs (load only when needed): `../elxie-firmware/docs/product/{ARCHITECTURE.md,ELXIE_CORE.md,PROTOCOLS.md}`

## Active BLE & client map (current paths until migrated)

- Product client: `lib/ble/protocolClient.ts`, `context/BleContext.tsx`
- Profile simulation & sync fixtures: `lib/robot/{RobotLink.ts,sim/,mockSync/}`
- UI consumers: `components/Bluetooth*.tsx`, `components/ControlPanel.tsx`, `components/JoystickController.tsx`, `app/rc-mode/`, `app/settings/firmware/`

## Coding & TSX standards

- Section order for every new or refactored `.tsx` file:
  1. Grouped imports (React/Next -> third-party -> `@/` internal aliases -> CSS/style modules last)
  2. Exported `Props` interface/type and local payload types
  3. Module-level constants and pure helpers (no `window`/`navigator.bluetooth` calls)
  4. Single named function component (`export function Foo(...)`) with destructured props and early-return guards
  5. Hooks in order: context/router -> `useRef` -> `useState` -> derived values/`useMemo` -> `useEffect` (with cleanup) -> event handlers (`useCallback` only when passed to memoized children or effect deps)
  6. Clean JSX (no inline BLE serialization, DB calls, or large nested sub-renders)
- Remove unused imports and types inside files you edit; never delete a shared file or export without confirming zero references via search.
- Use `git mv` when relocating files so history stays intact.

## Boundaries & state ownership

- Keep wire parsing and validation pure and separate from Web Bluetooth API calls and React components; route hardware/BLE access through `lib/ble/`, `lib/robot/`, or `features/bluetooth/`.
- Use a common device client interface across real BLE, mock sync, and simulation; never sync simulated progress into child records.
- Robot is authoritative for physical gameplay, stars, unlocks, and saved programs; backend owns accounts, ownership, and child identity.
- Connecting or opening the editor must not acquire motion leases or auto-execute programs.

## Verification & output

- Run targeted tests in `lib/ble/` and `lib/robot/`, plus `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` as appropriate.
- Never create unsolicited `.md` files; keep local secrets out of Git; do not upgrade deps, commit, push, or deploy unless requested.

<!-- BEGIN:nextjs-agent-rules -->

Follow Next.js conventions in this repo; verify against `node_modules/next/dist/docs/` before changing framework APIs.

<!-- END:nextjs-agent-rules -->
