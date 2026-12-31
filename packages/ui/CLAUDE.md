# packages/ui (`@attendo/ui`)

The design system (spec section 9): tokens, the motion registry, the 9.6 components (Stage 1 TG9)
and their Storybook stories.
`packages/ui` imports nothing from features or the app (spec 4.5).

| File | What's inside | Open it when |
|---|---|---|
| `tokens.css` | Every token as a CSS variable: 9.2 colours (light, dark, "Match device"), 9.3 faces and type scale, 9.4 spacing, 9.5 radius and depth | Any colour, size or shadow; adding a theme |
| `../config/tailwind/theme.css` | Tailwind 4 `@theme` mapping the tokens to utilities, and the `dark:` variant | A utility class is missing or wrong |
| `src/color/oklch.ts` | OKLCH to sRGB by hand, WCAG luminance and contrast | Checking a colour's contrast |
| `src/color/tokens.ts` | The colour token names and the A11Y-N-002 pair list | Adding a colour token or a contrast pair |
| `src/shape/concentric.ts` | Radius scale and `innerRadius()` (DS-U-001) | Nesting rounded boxes |
| `src/color/contrast.test.ts` | A11Y-N-002: every listed pair, every theme, read from the real `tokens.css` | The contrast test fails |
| `src/tokens.test.ts` | 9.3 to 9.5 scales in `tokens.css` match the spec exactly | Changing a non-colour token |
| `test/tokens-css.ts` | Test helper that parses `tokens.css` (read through Vite `?raw`) | A test can't find a rule |
| `src/motion/modes.ts` | 9.8 motion registry: `MotionMode`, `MotionTokens`, Apple and None values, `resolveMotionMode` (SET-F-030) | Anything that moves; adding a motion mode |
| `.storybook/` | Storybook 11 with `@storybook/nextjs`: `main.js` (stories glob), `preview.js` (tokens, component styles, and the Theme and Motion switches), `storybook.lock` (Storybook's own record of its first version here, never edited by hand) | Storybook won't build or a story looks unthemed |
| `src/foundations/` | Foundations stories: colours and contrast pairs in both themes, type, spacing, radius and depth, motion tokens; `theme-panels.tsx` draws Light and Dark side by side | Checking a token by eye; adding a story |
| `src/components/` | The 9.6 components, one file each with its `*.stories.tsx` (every state): Button and IconButton, Avatar, Spinner (for whatever is on its way), TextField (times and dates too, with `type`), Card, SegmentedControl, Chip, Toast (sonner; one at a time for each `slot`; with a `close` button it stays until a button is pressed), EmptyState, ErrorNote, Skeleton, Navigation, ProgressDots, ProgressBar, MarkButtons (8.4), SelectField (the browser's own list in TextField's look) and TextAreaField (more than one line), on the `field.tsx` that all three share, the timetable's WeekGrid with the rows and lanes of `week-rows.ts` (8.5), the calendar's MonthGrid (8.5) and DayKind, a kind of day's tint, mark and chip, which the month and the strip of days share (5.5), the mascots (9.7): Mascot (still, for server pages), MovingMascot (its idle loops), Nucleotide (the onboarding finish); SwipeStack (8.4), cards that a finger swipes off; the panels over the page: Sheet, with a SheetFoot that stays in sight below what scrolls, but on a very low screen, and Menu (on Radix); and `motion-root.tsx`; `helpers.ts` holds their pure rules; `icons.tsx` holds the bold-only icons that public pages draw (Phosphor's components ship all six weights) | Any button, field, card, toast, navigation; adding a component |
| `components.css` | The components' styles: plain CSS on the tokens, `ui-` classes, motion through the `--motion-*` variables | A component looks wrong; a size or state changes |
| `src/motion/css.ts` | The registry as CSS: each spring as the `linear()` curve Motion plays, `motionVariables` and `motionStyle` (what `MotionRoot` sets) | A CSS transition's timing; MOT-U-009 |
| `src/motion/on-screen.ts` | `watchOnScreen`: whether an element can be seen, which idle loops wait for (9.7, 13.4) | A loop that should pause |
| `src/motion/finger.ts` | Every gesture's start: `useFinger` (one finger, or the mouse, on an element: hold, drag, let go), its speed as it lets go, and `setOff` and `moveTo`, which send a Motion value on from there | Anything a finger moves |
| `src/motion/presence.ts`, `src/motion/sheet-pull.ts`, `src/motion/swipe-card.ts` | `usePresence` keeps a panel on the page until its closing transitions end; where a pulled sheet goes, and when it leaves; how a swiped card turns, leans back and flies off (MOT-U-003, 004) | A panel that comes and goes; how a sheet or a card moves |
| `src/theme/resolve-theme.ts` | SET-F-010: Light, Dark or Match device to the `data-theme` attribute, and `watchTheme` for live device changes | Theme switching |
| `e2e/`, `playwright.config.js` | Story checks on the built Storybook: every story in Light and Dark through axe and against its screenshot baseline in `e2e/__screenshots__/` (14.1 Visual), the 9.6 sizes and the 9.8 motion rules (`stories.spec.ts`), the sheet and the menu under fingers, mouse and keyboard (`panels.spec.ts`), the swipe cards (`swipe.spec.ts`), the week, the month and their tints' contrast (`calendar.spec.ts`), toasts that share a slot, or stay (`toasts.spec.ts`), with `story.ts` for what they share: a finger through the browser's own input, and a clock that a check moves frame by frame; `serve-storybook.mjs` serves the built Storybook; `in-container.mjs` runs them in Playwright's container image, where the baselines come from | A story check fails or a component's look changes on purpose; adding a component's size check |

## Rules

- Tokens live only in `tokens.css`. Components use `var(--token)` in `components.css` (the app
  may add Tailwind utilities through `className`), never raw colours or shadows; the only raw
  sizes are the 9.6 component sizes.
- Components: no user-facing strings (every label is a prop); the app imports each one by path
  (`@attendo/ui/components/button`), so a server page never pulls in a client component. Only
  SegmentedControl, MarkButtons, WeekGrid, MonthGrid, Toast, MovingMascot, MotionRoot, Sheet, Menu
  and SwipeStack are `'use client'`.
- A day's kind is never told by its tint alone (9.2): its mark has a shape of its own, its word
  stands beside it in a DayChip (the legend, the agenda), and a day's label names it.
- Panels: the page under one never gets the press that closes it, which on a phone comes as a
  click after the finger has lifted. A pane of its own takes the whole press (`menu.tsx`).
- What sticks or is fixed at the bottom may not cover what has the focus: it gives its scroller a
  scroll padding of its own height (`--ui-nav-clearance`, `--sheet-foot`, and `--ui-toast-room`,
  which is 0 but while a toast that stays is there).
- If a contrast pair fails, change only that token's L in steps of 0.01, note it in `tokens.css`,
  and record it in ADR-0014. Never lower a minimum.
- Themes: `<html data-theme="light|dark">`, or no attribute for "Match device". The dark values
  appear twice in `tokens.css` (attribute and media query); the test fails if they differ.
- Token names avoid Tailwind's theme namespaces (`--color-*`, `--text-*`, `--font-*`,
  `--spacing-*`, `--radius-*`, `--shadow-*`), otherwise the theme would map a name onto itself.
- Utilities: colours `bg-paper`, `text-ink`, `bg-ok/12`; type `text-h1 font-display`
  (`text-number-xl` also needs `tabular-nums`); spacing `p-4` is 16 px (step N is N x 4 px, only
  0, 1, 2, 3, 4, 6, 8, 12, 16); radius `rounded-16`; depth `shadow-button`, `shadow-card`,
  `shadow-overlay`. Off-scale Tailwind defaults (`p-5`, `bg-white`, `rounded-lg`) don't exist.
- The app sets `--font-bricolage` on `<html>` with `next/font` (`variable` option); without it
  the display face falls back to the body stack.
- Motion: components read durations and springs only from `src/motion/modes.ts`, never
  hard-coded values (ADR-0013): CSS transitions use the `--motion-*` variables from
  `src/motion/css.ts`, set by `MotionRoot`. Without it, or in None mode, everything is instant.
  Motion for React is for gestures only (ADR-0028): a motion value and `animateSingleValue`, not its
  components, which weigh 28 KB more (ADR-0013). They read the mode from `useMotionRootMode()`, and
  the app loads such a component when it's first needed.
- Storybook: `pnpm --filter @attendo/ui storybook` serves http://localhost:6006. CI builds it
  when this package or one it depends on changes (`turbo run build-storybook --affected`), then
  runs the story checks in Playwright's container image: `pnpm --filter @attendo/ui
  build-storybook && pnpm --filter @attendo/ui test:visual` (Docker). Every new story is checked
  automatically; any axe violation or changed pixel fails. A new story, or a look changed on
  purpose, needs its baselines: run `test:visual --update-snapshots`, look at each new image and
  commit them with the change, so the pull request shows the image diffs. Without Docker,
  `test:stories` runs the same checks without comparing screenshots (set
  `PLAYWRIGHT_CHROMIUM_EXECUTABLE` where the browser download is blocked).
- Coverage gate: 80% (spec 14.1), over `src/**/*.{ts,tsx}`: the components count, stories and
  `src/foundations/` don't. Component tests render to HTML with `react-dom/server`; the panels'
  presses, keys and pulls, the mark buttons' presses, the swiped cards and the month's focus run in
  jsdom (`panels.test.tsx`, `mark-buttons.test.tsx`, `swipe-stack.test.tsx`, `month-grid.test.tsx`,
  ADR-0030). Tests that prove a spec item name its ID.
