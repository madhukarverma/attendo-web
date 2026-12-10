# packages/ui (`@attendo/ui`)

The design system (spec section 9): tokens now, components and Storybook from later task groups.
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

## Rules

- Tokens live only in `tokens.css`. Components use Tailwind utilities or `var(--token)`, never
  raw colours, sizes or shadows.
- If a contrast pair fails, change only that token's L in steps of 0.01, note it in `tokens.css`,
  and record it in ADR-0014. Never lower a minimum.
- Themes: `<html data-theme="light|dark">`, or no attribute for "Match device". The dark values
  appear twice in `tokens.css` (attribute and media query); the test fails if they differ.
- Token names avoid Tailwind's theme namespaces (`--color-*`, `--text-*`, `--font-*`,
  `--spacing-*`, `--radius-*`, `--shadow-*`), otherwise the theme would map a name onto itself.
- Utilities: colours `bg-paper`, `text-ink`, `bg-ok/12`; type `text-h1 font-display`
  (`text-number-xl` also needs `tabular-nums`); spacing `p-4` is 16 px (step N is N x 4 px, only
  1, 2, 3, 4, 6, 8, 12, 16); radius `rounded-16`; depth `shadow-button`, `shadow-card`,
  `shadow-overlay`. Off-scale Tailwind defaults (`p-5`, `bg-white`, `rounded-lg`) don't exist.
- The app sets `--font-bricolage` on `<html>` with `next/font` (`variable` option); without it
  the display face falls back to the body stack.
- Coverage gate: 80% (spec 14.1). Tests that prove a spec item name its ID.
