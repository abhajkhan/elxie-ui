# ELXIE companion app documentation

Start with [ELXIE Core](core-docs/ELXIE_CORE.md) for product scope and the [Milestone 1 implementation plan](core-docs/IMPLEMENTATION_PLAN.md) for delivery order. For the robot data discussion, review the [open decisions](gameplay/GAME_DATA_AND_SYNC_DECISIONS.md).

## Core documents and planning

- [Architecture](core-docs/ARCHITECTURE.md) records approved system boundaries and design decisions. [Protocols](core-docs/PROTOCOLS.md) describes communication semantics and candidate wire formats.
- [System audit](core-docs/SYSTEM_AUDIT.md) identifies integration risks. [Baseline verification](core-docs/BASELINE_VERIFICATION.md) records checks performed and their limitations.
- The [earlier companion app plan](planning/COMPANION_APP_DEVELOPMENT_PLAN.md) provides historical context. Follow the core documents where plans differ.

## Gameplay

| Guide | What it covers |
| --- | --- |
| [Adventure missions](gameplay/ADVENTURE_MISSIONS.md) | The 22 mission previews, chapter milestones and what the app supports today |
| [Game data and sync decisions](gameplay/GAME_DATA_AND_SYNC_DECISIONS.md) | Questions for product review, impact on app and firmware, and decision deadlines |
| [Game data and synchronisation](gameplay/GAME_DATA_AND_SYNC.md) | Robot records by screen, offline recovery, cloud sync and integration tests |

## App UI

| Guide | What it covers |
| --- | --- |
| [App navigation](app-ui/APP_NAVIGATION.md) | Screen routes, profile switches and parent actions |
| [UI design system](app-ui/UI_DESIGN_SYSTEM.md) | Shared components, colours, spacing and styles |
| [UI redesign workflow](app-ui/UI_REDESIGN_WORKFLOW.md) | Saving a baseline, comparing versions and restoring individual screens |

## Earlier firmware references

- [System design](firmware/New%20Architecture%20and%20System%20Design.md) explains the robot’s responsibilities and architecture.
- [Communication JSON contract](firmware/Communication_JSON_Contract.md) describes the existing messages. Sections 20–21 cover legacy game results. The proposed Adventure sync messages still need firmware agreement.

## Testing and release

- [Testing guide](testing-and-release/TESTING_GUIDE.md) covers automated checks, simulator exercises and manual testing.
- [Release readiness](testing-and-release/RELEASE_READINESS.md) lists the evidence, hardware checks and sign-off needed for a release.

## Logs and archive

- [UI updates](logs/UI_updations.md) traces changes to the user experience.
- [Daily developer logs](logs/) record changes, verification and open issues. Use one file per day named `Developer_Log_YYYY-MM-DD.md`.
- [Legacy game specifications](archive/legacy-games/) describe older challenge routes still present in the codebase.
