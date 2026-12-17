# App navigation

## From launch to Home

[Route protection](../../proxy.ts) sends signed-out visitors from `/` to `/welcome`. Welcome offers `/sign-up` and `/sign-in`. Signed-in visitors to Welcome return to Home. [LoginSession](../../components/LoginSession.tsx) checks whether the current tab can resume the Clerk session. Test refresh and a fresh tab separately.

A newly accepted login or signup shows the [ELXIE greeting](../../components/LoginGreeting.tsx) over the destination screen. Tap anywhere, press Escape or wait 3.6 seconds to continue. The underlying app can load while the greeting plays. A pending Connect ELXIE dialog waits until the greeting closes and appears only if a connection is still needed. Approved session refreshes and Home visits skip it.

[Family setup](../../components/FamilySetup.tsx) runs at Home. The setup steps share the same URL.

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

[Shell routing](../../lib/ui/shellRoutes.ts) separates root views, nested views and standalone screens. [BottomNav](../../components/BottomNav.tsx) defines active tabs. The [legacy challenge routes](../../app/playground/%5Bmode%5D/challenges/) still exist separately from the [22 previews](../gameplay/ADVENTURE_MISSIONS.md).

## Development overlay

In `npm run dev`, visit Home and finish setup. Once the dashboard renders, a floating **DEV** button appears above the bottom navigation. It follows you across Home, Adventure, Programs, Journal, Playground, chapter and mission previews, and Settings. Preview the login greeting at normal or half speed. Skipping or finishing the preview returns you to the panel on the same page.

The launcher is absent during authentication, setup, profile selection, Free Ride, live games and standalone screens. Its state lives in the signed-in shell. Reloading, signing out or leaving that shell clears it. See [panel checks](../testing-and-release/TESTING_GUIDE.md#developer-controls).
