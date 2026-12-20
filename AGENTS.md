# ELXIE UI repository — agent instructions

Independent Next.js repository paired with sibling `../elxie-firmware/`.

## Active BLE & client map

- Types & contracts: `types/protocol.ts`, `types/robot.ts`, `contracts/` (packaged from firmware; do not hand-edit generated tarballs)
- BLE transport & protocol: `lib/ble/{constants.ts,deviceState.ts,diagnostics.ts,errors.ts,freeRide.ts,lineReader.ts,product.ts,productChannel.ts,protocolClient.ts,transport.ts}`
- Product client: `lib/ble/protocolClient.ts`, `context/BleContext.tsx`; profile simulation and sync fixtures: `lib/robot/{RobotLink.ts,sim/,mockSync/}`
- UI consumers: `components/Bluetooth*.tsx`, `components/ControlPanel.tsx`, `components/JoystickController.tsx`, `app/rc-mode/`, `app/settings/firmware/`
- Generated/synced (do NOT edit directly): `public/elxie-blocks/` (sync via `../elxie-firmware/tools/sync-blocks-editor.mjs`)
- Docs (load only when needed): `docs/product/` or `../elxie-firmware/docs/product/PROTOCOLS.md`, `docs/testing-and-release/TESTING_GUIDE.md`

## Boundaries & state ownership

- Keep wire parsing/validation pure and separate from Web Bluetooth API calls and React components.
- Use a common device client interface across real BLE, mock sync, and simulation; never sync simulated progress into child records.
- Robot is authoritative for physical gameplay, stars, unlocks, and saved programs; backend owns accounts, ownership, and child identity.
- Connecting or opening the editor must not acquire motion leases or auto-execute programs.

## Verification & output

- Run targeted tests in `lib/ble/` and `lib/robot/`, plus `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` as appropriate.
- Never create unsolicited `.md` files; keep local secrets out of Git; do not upgrade deps, commit, push, or deploy unless requested.

<!-- BEGIN:nextjs-agent-rules -->

Follow Next.js conventions in this repo; verify against `node_modules/next/dist/docs/` before changing framework APIs.

<!-- END:nextjs-agent-rules -->
