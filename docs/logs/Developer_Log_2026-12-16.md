# ELXIE UI developer log · 16 December 2026

This log groups the day’s changes by implementation stage. Later entries record revisions to earlier designs. See [UI updates](../UI_updations.md) for the full user flows and implementation notes.

## Parent onboarding and child profiles · de49f70

| Update | Implementation and behavior |
| --- | --- |
| 01 · Welcome | Added the ELXIE wordmark, animated orange robot and two parent account actions. Signed-out visits to Home open [Welcome](../../app/welcome/page.tsx). |
| 02 · Parent authentication | Styled Clerk login and registration with shared typography, colors and a Back link. Children use profiles under a parent account. The initial signed-in signup prompt was removed in update 23. |
| 03 · Setup | Added progress dots, Back controls and robot expressions for introduction, connection and child registration. Returning families with saved children go directly to Home after login. |
| 04 · Connection | Offered Bluetooth pairing, deferred connection and simulation. Added guidance for unsupported browsers, cancelled pairing and connection errors. |
| 05 · Child registration | Replaced automatic Owl assignment with a choice of Owl A or Turtle B. Accept names of 1–14 trimmed characters, highlight the selected card and disable an assigned card with its owner’s name. |
| 06 · Profile picker | Open **Who’s playing?** after saving. Show a second-child action on Home and in the picker until both slots are filled. |
| 07 · Profile switching | Show the child’s name, animal and card on Home. Keep the selection across app navigation and show a reminder when the robot has a different card inserted. |
| 08 · Profile restoration | Use the active robot card, restored simulator card or cached device card, falling back to the first child. Added retry and continue-without-profile actions when loading fails. |
| 09 · Simulator | Added simulated card registration, insertion, restart and restoration. Scope local simulation data to the parent. Update 16 removes the Home controls. |
| 10 · Branding | Applied the orange mascot and expressions to Home, fullscreen view, connection dialog, controller, Colour Quest, offline screen and app icons. Respect reduced motion and keep the driving mascot still. |
| 11 · Rendering and caching | Fixed the signup-to-Home hydration and component errors. Updated the service worker to cache only immutable Next.js assets and bypass private pages, API responses and server component requests. |

## Home and navigation · 434e7ba

| Update | Implementation and behavior |
| --- | --- |
| 12 · Profile and parent controls | Removed the fixed header and reserved space. Added adjacent profile and Settings icons. The lock shows hold progress, cancels on early release or loss of focus, supports keyboard input and unlocks after 1.5 seconds. Leaving Settings relocks it. |
| 13 · Navigation | Replaced the old tabs with [Home, Adventure, Programs and Journal](../../components/BottomNav.tsx). Kept Free Ride accessible from Home and added a return path from Blocks to Programs. |
| 14 · Lighting | Removed the Home color wheel and lighting commands. Kept lighting in Free Ride and used the former lights tile for Journal. |
| 15 · Battery display | Added Robot and Remote gauges. Show red below 20%, preserve zero and display a dash for missing readings. Revised Home to stack compact readings on the right with Trust on the left. Settings retains full gauges. |
| 16 · Home cleanup | Removed robot management, simulator controls, the old progress carousel and standalone connection button. Kept setup choices, Settings Bluetooth controls and the Free Ride connection prompt. |
| 17 · Mission catalogue | Added four illustrated chapters and 22 mission previews to [Playground](../../app/playground/page.tsx). Home opens the first chapter or the full catalogue. Legacy game links redirect to Playground. |
| 18 · Mission details | Added materials, tasks, hints, star goals, learning takeaways and expandable guides where available. Previews do not send robot commands or award progress. |
| 19 · Explorer Journal | Added the selected child’s name and animal, four chapter groups and 22 tappable stamps. Revised each stamp to show the mission number, icon, name and three outlined stars. Scores await robot results. |
| 20 · Adventure trail | Expanded spacing between numbered stops, widened the dashed trail and differentiated chapter landscapes. Added animated robot and animal artwork, flowers and scenery with reduced-motion support. |
| 21 · Back navigation | Changed the Back button on chapter and mission previews to return directly to the Adventure map. |

## Session and layout fixes · Working tree

| Update | Implementation and behavior |
| --- | --- |
| 22 · Login persistence | Added a [session check](../../components/LoginSession.tsx) before rendering the app or syncing the parent. A refresh in the same tab and build keeps the approved login. A missing or mismatched marker triggers sign-out of the restored session. This clears the local progress cache and can sign out other tabs sharing that Clerk session. |
| 23 · Signup | Removed the existing-account prompt. Opening signup with an approved account starts fresh. A pending login marker lets a newly created session finish verification across redirects. |
| 24 · Settings visibility | Removed locks from loading, introduction, connection, registration and the child picker. Only Home exposes the lock. Direct visits to locked Settings or firmware return to Home. |
| 25 · Button clipping | Reproduced clipping on login and signup. Added horizontal padding to the [shared Clerk card](../../components/ui/AuthScreen.tsx) and allowed Welcome and form grid columns to shrink on narrow screens. |

## Verification and follow-up

- All 39 automated tests passed, including four [session regression tests](../../lib/ui/loginSession.test.ts). TypeScript and targeted lint checks passed. Repository-wide lint reported unrelated errors.
- Chromium checks covered Welcome, login and signup at 320, 360, 390 and 768 px. Simulated family data covered setup, registration, the picker, Home, Adventure, Journal, Playground, Programs and Settings at the same widths. No additional button clipping was found.
- Earlier checks covered card selection and restoration, lock gestures, navigation, battery display states, four chapters and all 22 mission previews.
- Live Clerk authentication across launches, production database writes, physical card registration and hardware battery readings still need end-to-end verification. The Clerk route matcher deprecation was reviewed. Migration remains pending.
