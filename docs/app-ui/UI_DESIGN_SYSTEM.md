# Companion app design system

Use the signed-in `/design-system` gallery to inspect components. The [theme stylesheet](../../app/elxie-design.css) defines the tokens under `.elxie-theme`. [Core screens](../../app/core-screens.css) and the [mobile shell](../../app/mobile-shell.css) handle screen layout.

## Color and hierarchy

All token names below use the `--elxie-` prefix.

| Purpose | Token and value |
| --- | --- |
| Page and card backgrounds | `canvas` #F7F3EA, `surface` #FFFFFF |
| Main text and captions | `ink` #172B40, `muted` #536171 |
| Primary action and focus ring | `action` #276D65, `blue-ink` #185E91 |
| Decorative accents | `teal` #4D9C91, `coral` #E88F79, `amber` #E8B65E, `blue` #159DD8 |
| Feedback | `success` #28684F, `warning` #785013, `danger` #A43438 |

Use the soft card tones for grouping. Pair color with a label or symbol. For example, show a dash for a missing battery reading and preserve a real 0%.

## Assemble a screen

1. Use `.elxie-page` around `.elxie-content.elxie-stack`. Content centers at up to 30rem. The stack gap is 1rem. The shared two-column grid collapses below 359px.
2. Use Fredoka for headings and Nunito for body text, loaded in [the root layout](../../app/layout.tsx). Use one `.elxie-title` (1.75–2.125rem), then `.elxie-section-title` (1.375rem). Body text is 1rem and captions are 0.875rem.
3. Choose [shared primitives](../../components/ui/primitives.tsx). Use ButtonLink for navigation, Button for actions and IconButton with a descriptive label for compact controls. Card groups content, StatusPill shows a short state and ProgressBar exposes a numeric value.
4. Use the spacing scale of 4, 8, 12, 16, 24 and 32px at the default root size. The standard button radius is 1rem and the card radius is 1.25rem. Allow long labels to wrap.
5. Check keyboard order, the 3px focus outline, 3rem primary touch targets and safe areas around fixed navigation. Test at 320px and with enlarged text.

## Adventure and avatars

The [trail stylesheet](../../app/adventure/trail.module.css) gives each chapter a gradient and a contrasting route. Keep chapter names and mission numbers visible even when color is unavailable.

| Adventure | Gradient | Route |
| --- | --- | --- |
| Hello, ELXIE! | Aqua to lime | #119B89 |
| Card Magic | Peach to pink | #E85480 |
| ELXIE Can See! | Lemon to apricot | #EC831F |
| Road Builders | Sky to lavender | #5675DA |

Use [ElxieRobot](../../components/ui/ElxieRobot.tsx) for the companion and [profile cards](../../components/ProfileCards.tsx) for Owl and Turtle. Preserve the original proportions of [brand artwork](../../public/brand/). Keep decorative trail friends outside the interaction and reading order. Give meaningful images accessible names. Respect reduced motion and check that resting artwork leaves labels and tap targets clear.

## Home robot card

The [robot card](../../components/home/RobotCard.tsx) owns its [local styles](../../components/home/RobotCard.module.css). A borderless rounded square with the orange radial glow frames the existing floating ELXIE. A cursive “ELXIE” name plate (Pacifico, black stroke) overlaps its top edge, and the heart, battery and connection controls sit side by side on its bottom edge. The connection control opens the shared connection dialog when offline and a status dialog when connected; it never acquires motion control. Their symbols identify actions. Actual values come from the existing dialogs. Tapping the avatar plays the login greeting’s hand wave instead of opening a fullscreen view. Keep the controls separate from the avatar button and preserve the shared reduced-motion behavior.
