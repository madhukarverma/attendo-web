# ADR-0012: A new "bold and playful" visual identity, not the Android look

- Status: Accepted
- Date: 2026-12-10

## Context

The existing Android app has its own look, but Attendo Web is a new product for a new audience on
the web (ADR-0001). The Owner wants it to feel confident, warm and fun for students, and above all
not AI-generated: the Owner's "never do" list (20.2) names the patterns that make an interface
look generic, such as purple-to-blue gradients, glassmorphism, Inter, emoji icons and untouched
component-library defaults.

## Decision

- Attendo Web uses the "bold and playful" identity in spec 9.1:
  - chunky shapes with a solid "pressable" depth (9.5);
  - a bright sunflower brand colour (`--brand`) on a crisp, cool tinted white (`--paper`), not
    cream (9.2);
  - heavy display type in Bricolage Grotesque, self-hosted with `next/font` (3.3, 9.3);
  - three mascots based on the parts of a DNA nucleotide (9.7).
- Nothing in the 20.2 list may appear anywhere in the product.
- The tokens (colour, type, spacing, radius, depth) live as CSS variables in
  `packages/ui/tokens.css`, and every component in `packages/ui` is styled to section 9, with
  Storybook stories for every state (9.6).
- The Android app's look isn't carried over.

## Consequences

- A distinctive, recognisable product rather than a template.
- Every component needs custom styling on top of the Radix primitives, which is more work than
  using a component kit's defaults.
- A bright yellow brand can't carry text well, so text on it is `--on-brand` (dark ink) and the
  contrast test (A11Y-N-002) checks the pair in every theme (ADR-0014).
- Mascot artwork has to be drawn and kept consistent, and is needed before the screens that use
  it.
- Reviews check new UI against the 20.2 list as well as the tokens.

## Alternatives considered

- Port the Android look: familiar to existing users, but it was designed for another platform and
  doesn't match the brief.
- A neutral component-kit look (for example shadcn/ui defaults): fast, but exactly the generic
  look 20.2 rules out.
