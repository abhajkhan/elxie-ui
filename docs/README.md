# ELXIE companion app documentation

For an overview of the work ahead, start with the [development plan](planning/COMPANION_APP_DEVELOPMENT_PLAN.md). For the current product review, start with the [ten gameplay and sync decisions](gameplay/GAME_DATA_AND_SYNC_DECISIONS.md).

## Planning

The [companion app development plan](planning/COMPANION_APP_DEVELOPMENT_PLAN.md) groups the roadmap by phase and lists dependencies, firmware work and acceptance checks.

## Gameplay

| Guide | What it covers |
| --- | --- |
| [Adventure missions](gameplay/ADVENTURE_MISSIONS.md) | The 22 mission previews, chapter milestones and what the app supports today |
| [Game data and sync decisions](gameplay/GAME_DATA_AND_SYNC_DECISIONS.md) | Open product questions, recommendations and space to record decisions |
| [Game data and synchronisation](gameplay/GAME_DATA_AND_SYNC.md) | Proposed scoring rules, storage and progress exchange between ELXIE, phone and server |

## App UI

| Guide | What it covers |
| --- | --- |
| [App navigation](app-ui/APP_NAVIGATION.md) | Screen routes, profile switches and parent actions |
| [UI design system](app-ui/UI_DESIGN_SYSTEM.md) | Shared components, colours, spacing and styles |
| [UI redesign workflow](app-ui/UI_REDESIGN_WORKFLOW.md) | Saving a baseline, comparing versions and restoring individual screens |

## Firmware and communication

- [System design](firmware/New%20Architecture%20and%20System%20Design.md) explains the robot’s responsibilities and architecture.
- [Communication JSON contract](firmware/Communication_JSON_Contract.md) describes the existing messages. Sections 20–21 cover legacy game results. The proposed Adventure sync messages still need firmware agreement.

## Testing and release

- [Testing guide](testing-and-release/TESTING_GUIDE.md) covers automated checks, simulator exercises and manual testing.
- [Release readiness](testing-and-release/RELEASE_READINESS.md) lists the evidence, hardware checks and sign-off needed for a release.

## Logs and archive

- [UI updates](logs/UI_updations.md) traces changes to the user experience.
- [Daily developer logs](logs/) record changes, verification and open issues. Use one file per day named `Developer_Log_YYYY-MM-DD.md`.
- [Legacy game specifications](archive/legacy-games/) describe older challenge routes still present in the codebase.
