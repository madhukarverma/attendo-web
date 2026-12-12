// Every story gets the real tokens, the component styles and two toolbar switches: Theme (Light,
// Dark, or "Match device": no data-theme, so prefers-color-scheme decides, the same rule as the
// app, SET-F-010) and Motion (Apple or None, 9.8), which sets the registry's CSS variables on
// <html> the way MotionRoot does in the app.
import '../tokens.css';
import '../components.css';
import './preview.css';
import { motionStyle } from '../src/motion/css.ts';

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
    motion: {
      description: 'Motion',
      toolbar: {
        title: 'Motion',
        icon: 'lightning',
        items: [
          { value: 'apple', title: 'Apple' },
          { value: 'none', title: 'None' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light', motion: 'apple' },
  decorators: [
    (Story, context) => {
      const root = globalThis.document.documentElement;
      const theme = String(context.globals.theme ?? 'light');
      if (theme === 'device') delete root.dataset.theme;
      else root.dataset.theme = theme;
      const motion = context.globals.motion === 'none' ? 'none' : 'apple';
      root.dataset.motion = motion;
      for (const [name, value] of Object.entries(motionStyle(motion))) {
        root.style.setProperty(name, value);
      }
      return Story();
    },
  ],
  parameters: { layout: 'padded', backgrounds: { disable: true } },
};

export default preview;
