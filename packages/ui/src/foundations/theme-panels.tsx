// Story helper: renders the same content in a Light and a Dark panel side by side, so a token is
// checked in both themes at once (9.2). Panels set data-theme, which tokens.css scopes to.
import type { CSSProperties, ReactNode } from 'react';

import { THEMES, type Theme } from '../color/tokens';

const row: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
  gap: 'var(--space-4)',
};

const panel: CSSProperties = {
  background: 'var(--paper)',
  color: 'var(--ink)',
  border: '2px solid var(--line)',
  borderRadius: 'var(--corner-16)',
  padding: 'var(--space-4)',
};

const heading: CSSProperties = {
  margin: '0 0 var(--space-3)',
  fontSize: 'var(--type-small-size)',
  fontWeight: 'var(--type-body-strong-weight)',
  color: 'var(--ink-2)',
};

const TITLES: Record<Theme, string> = { light: 'Light', dark: 'Dark' };

export function ThemePanels({ children }: { readonly children: (theme: Theme) => ReactNode }) {
  return (
    <div style={row}>
      {THEMES.map((theme) => (
        <section key={theme} data-theme={theme} style={panel} aria-label={TITLES[theme]}>
          <h2 style={heading}>{TITLES[theme]}</h2>
          {children(theme)}
        </section>
      ))}
    </div>
  );
}
