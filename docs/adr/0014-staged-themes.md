# ADR-0014: Themes staged, Light and Dark first

- Status: Accepted
- Date: 2026-12-10

## Context

Students use Attendo in bright classrooms and late at night, so Light and Dark are needed from
the first release. The Owner also wants more themes, custom colours and a font picker (SET-F-010,
SET-F-020), but building them all before the core features would delay launch. Every theme must
stay readable: low-contrast dark mode is on the "never do" list (20.2), and the product must meet
WCAG 2.2 AA (A11Y-N-001).

## Decision

- Stage 1 ships Light and Dark, plus "Match device", the default (SET-F-010). The choice is
  stored in `user_preferences.theme` and applies instantly.
- Stage 9 adds Ledger, Neon, Pastel, Code (VS Code-like dark) and Custom, where each token in 9.2
  can be set with a hex value and a live check warns below 4.5:1. It also adds the font picker
  (SET-F-020); font files load only when chosen.
- Themes are sets of the same CSS variables (OKLCH, 9.2) in `packages/ui/tokens.css`. Components
  use only tokens, never raw colours, so a theme is a new set of values, not new component code.
- The contrast test (A11Y-N-002) guards every token change: a unit test in `packages/ui` converts
  the tokens to sRGB and checks the listed pairs in every theme (4.5:1 for text, 3:1 for status
  colours, focus and input borders), failing the build otherwise.
- If a pair fails, only that token's lightness (L) changes, in steps of 0.01, until it passes,
  and the new value is recorded below. A threshold is never lowered.

### Token adjustments (A11Y-N-002)

None yet. Each adjustment is listed here with the theme, token, old and new value, and the pair
that failed.

## Consequences

- Launch isn't held up by themes, while the token structure is ready for them.
- Every theme added later must pass the same contrast test before it ships (Stage 10 checks it
  covers every theme).
- axe runs on every page in both launch themes (14.1), so each page is tested twice.
- Custom colours chosen by a user can fall below the threshold; the live check warns them, but
  doesn't block their choice of their own colours.

## Alternatives considered

- All seven themes and the font picker at launch: delays the core features for a nice-to-have.
- Light only at launch: uncomfortable at night, and dark mode is expected on phones.
- Manual contrast checks in design review: easy to miss when one token changes.
