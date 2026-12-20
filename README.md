# ELXIE UI

Bluetooth-powered robot control and learning interface for the ELXIE platform.

## Overview

ELXIE UI is a mobile-first web application for the ELXIE robot. The Adventure tab shows the mission map and lets families preview chapters and missions. The app provides Free Ride controls and robot telemetry over Bluetooth, a Journal, and the ELXIE Blocks editor.

## Tech Stack

### Languages

- TypeScript
- JavaScript
- CSS
- HTML

### Frontend and application runtime

- Next.js 16
- React 19
- Tailwind CSS
- ESLint

### Robot communication and state management

- Web Bluetooth protocol client
- Product JSON protocol for robot commands and telemetry
- React context-based state management
- Real-time Free Ride telemetry

### Data and persistence

- MongoDB client support
- Local challenge progress tracking
- Browser-side state storage for session and gameplay data

### Tooling and deployment

- Node.js 20+
- npm
- Vercel deployment configuration
- Service worker registration for app-like runtime behavior

## Key Features

- Bluetooth connection lifecycle with handshake validation and live connection status
- Real-time robot telemetry for heading, obstacle detection, distance sensing, motion warnings, and battery info
- Manual joystick and directional control panel for robot movement
- Quick actions for LED color selection and audio feedback
- Adventure map, chapter and mission previews, and Explorer Journal
- Programs and the ELXIE Blocks editor
- User synchronization and authentication via Clerk
- Responsive mobile-first UI optimized for robot control sessions
- Protocol-driven architecture aligned to robot firmware behavior

## Project Structure

```text
.
├── AGENTS.md
├── CLAUDE.md
├── README.md
├── app/
│   ├── api/
│   ├── adventure/
│   │   ├── [id]/
│   │   └── page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   ├── manifest.ts
│   ├── page.tsx
│   ├── playground/
│   │   ├── blocks/
│   │   └── page.tsx
│   ├── profile/
│   ├── rc-mode/
│   ├── settings/
│   ├── sign-in/
│   └── sign-up/
├── components/
│   ├── games/
│   ├── AppHeader.tsx
│   ├── AppShell.tsx
│   ├── BluetoothConnectionGate.tsx
│   ├── BottomNav.tsx
│   ├── ColorWheelModal.tsx
│   ├── ControlPanel.tsx
│   ├── HomeDashboard.tsx
│   ├── JoystickController.tsx
│   ├── ServiceWorkerRegister.tsx
│   ├── SubPageHeader.tsx
│   └── UserSync.tsx
├── context/
│   └── BleContext.tsx
├── data/
│   └── gameCatalog.ts
├── docs/
├── lib/
│   ├── ble/
│   ├── blocksUnlock.ts
│   ├── colourQuest.ts
│   ├── colourQuest.test.ts
│   ├── mongodb.ts
│   ├── progressStore.ts
│   └── useProgressSummaries.ts
├── public/
├── types/
│   └── protocol.ts
├── .gitignore
├── eslint.config.mjs
├── next.config.ts
├── package-lock.json
├── package.json
├── postcss.config.mjs
├── proxy.ts
├── tsconfig.json
├── vercel.json
└──
```

### Directory overview

- `app/`: Next.js App Router screens and route-level pages
- `components/`: reusable UI and robot control interfaces
- `context/`: shared Bluetooth connection and robot state management
- `data/`: Adventure catalogue and legacy progress metadata
- `lib/`: persistence, device clients and protocol helpers
- `types/`: shared protocol types for robot communication and telemetry
- `public/`: static assets and app metadata
- [Documentation index](../elxie-firmware/docs) for planning, gameplay, UI, firmware, testing and release

## Getting Started

The UI installs its BLE schema and test frames from the pinned `@elxie/product-contract` tarball in `contracts/`. The firmware repository owns the editable files and the packaging command `node contracts/tools/pack-ui-contract.mjs <output-directory>`. When adopting a reviewed version, install its generated tarball with `npm install ./contracts/elxie-product-contract-<version>.tgz` and update the lockfile with it. Normal installs and builds use the checked-in artifact without the firmware checkout.

### Prerequisites

- Node.js 20 or later
- npm 10 or later
- A modern browser with Web Bluetooth support
- An ELXIE robot powered on and reachable from the browser

### Installation

```bash
git clone https://github.com/abhajkhan/elxie-ui.git
cd elxie-ui
npm install
```

### Run the application

```bash
npm run dev
```

Then open:

```text
http://localhost:3000
```

### Production build

```bash
npm run build
npm run start
```

### Linting and tests

```bash
npm run lint
npm test
```

## Notes

This repository is focused on the control and training interface for the ELXIE robot ecosystem. Full hardware interaction requires a compatible robot and browser permission for Bluetooth access. The project is structured to separate UI, state management, gameplay logic, and protocol communication so it remains maintainable as the robot platform evolves.
