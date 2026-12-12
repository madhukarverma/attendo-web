// Public entry of @attendo/ui. Tokens themselves live in ../tokens.css (import '@attendo/ui/tokens.css').
export {
  contrastRatio,
  inSrgbGamut,
  linearLuminance,
  oklchContrast,
  oklchToLinearSrgb,
  oklchToSrgb,
  parseOklch,
  relativeLuminance,
  toHex,
  type Oklch,
  type Rgb,
} from './color/oklch';
export {
  COLOR_TOKENS,
  CONTRAST_PAIRS,
  SUBJECT_TOKENS,
  THEMES,
  type ColorToken,
  type ContrastPair,
  type Theme,
} from './color/tokens';
export { CONCENTRIC_FLOOR, RADIUS_SCALE, innerRadius } from './shape/concentric';
export {
  MOTION_MODES,
  MOTION_MODE_NAMES,
  isMotionMode,
  motionTokens,
  resolveMotionMode,
  type MotionMode,
  type MotionTokens,
  type SpringToken,
  type TimedToken,
} from './motion/modes';
export {
  DARK_QUERY,
  THEME_CHOICES,
  isThemeChoice,
  resolveTheme,
  themeAttribute,
  watchTheme,
  type MatchMedia,
  type ResolvedTheme,
  type ThemeChoice,
} from './theme/resolve-theme';
export { motionStyle, motionVariables, springCurve, timedCurve, type CssCurve } from './motion/css';
// Components are imported one file at a time, so a server page never pulls in a client one:
// import { Button } from '@attendo/ui/components/button'. Their styles: '@attendo/ui/components.css'.
