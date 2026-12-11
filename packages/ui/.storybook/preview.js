// Every story gets the real tokens and a Theme switch in the toolbar: Light, Dark, or "Match
// device" (no data-theme, so prefers-color-scheme decides), the same rule as the app (SET-F-010).
import '../tokens.css';
import './preview.css';

/** @type {import('@storybook/nextjs').Preview} */
const preview = {
  globalTypes: {
    theme: {
      description: 'Theme',
      toolbar: {
        title: 'Theme',
        icon: 'contrast',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
          { value: 'device', title: 'Match device' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (Story, context) => {
      const root = globalThis.document.documentElement;
      const theme = String(context.globals.theme ?? 'light');
      if (theme === 'device') delete root.dataset.theme;
      else root.dataset.theme = theme;
      return Story();
    },
  ],
  parameters: { layout: 'padded', backgrounds: { disable: true } },
};

export default preview;
