# App navigation

## From launch to Home

[Route protection](../proxy.ts) sends signed-out visitors from `/` to `/welcome`. Welcome offers `/sign-up` and `/sign-in`. Signed-in visitors to Welcome return to Home. [LoginSession](../components/LoginSession.tsx) checks whether the current tab can resume the Clerk session. Test refresh and a fresh tab separately.

[Family setup](../components/FamilySetup.tsx) runs at Home. The setup steps share the same URL.

- **First visit** — Start setup, then choose Find ELXIE, Connect later or Use robot simulator. Enter a nickname of up to 14 characters, choose Owl or Turtle, save and select the named card.
- **Returning family** — Home uses the selected or active profile. The picker lets a parent add a second child using the unused card. Selecting a profile on the phone changes the app view. Insert the matching card to switch players on the robot.
- **Parent settings** — Hold the Home lock for 1.5 seconds. Releasing early cancels. Leaving the Settings area relocks it. The gesture controls presentation. Clerk and server authorization still apply.

## Main destinations

| Tab | Route | Where it leads |
| --- | --- | --- |
| Home | `/` | Profile selection, Adventure, Programs, Journal, Free Ride and the Settings lock |
| Adventure | `/adventure` | Numbered stops open mission previews. Chapter banners open chapter lists. |
| Programs | `/programs` | Open Blocks or resume the last workspace saved on this device. |
| Journal | `/journal` | Chapter headings open chapter lists. Stamps open mission previews. |

## Secondary routes and return paths

| Route | Behavior |
| --- | --- |
| `/playground` | Browse all four chapters. The Adventure tab stays active. |
| `/playground/2` → `/playground/2.6` | Example chapter and mission. Back to Adventure returns directly to the map from either view. Unknown single-segment IDs redirect to Playground. |
| `/playground/blocks?from=programs` | The editor exit returns to Programs. Without that origin it returns to Playground. |
| `/rc-mode` | Home opens Free Ride when connected. Otherwise it offers connection first. The roadmap proposes moving joystick control to diagnostics. |
| `/profile` | Redirects to Settings. |
| `/settings`, `/settings/firmware` | Locked visits return Home. Firmware has a standalone layout. |

[Shell routing](../lib/ui/shellRoutes.ts) separates root views, nested views and standalone screens. [BottomNav](../components/BottomNav.tsx) defines active tabs. The [legacy challenge routes](../app/playground/%5Bmode%5D/challenges/) still exist separately from the [22 previews](ADVENTURE_MISSIONS.md).
