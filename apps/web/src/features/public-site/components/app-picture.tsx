import type { CSSProperties } from 'react';
import blurred from '../pictures/blurred.json';
import classesDark from '../pictures/classes-dark.avif';
import classesLight from '../pictures/classes-light.avif';
import offlineDark from '../pictures/offline-dark.avif';
import offlineLight from '../pictures/offline-light.avif';
import subjectDark from '../pictures/subject-dark.avif';
import subjectLight from '../pictures/subject-light.avif';
import subjectsDark from '../pictures/subjects-dark.avif';
import subjectsLight from '../pictures/subjects-light.avif';
import swipeDark from '../pictures/swipe-dark.avif';
import swipeLight from '../pictures/swipe-light.avif';
import timetableDark from '../pictures/timetable-dark.avif';
import timetableLight from '../pictures/timetable-light.avif';

// The app itself on the landing page (10.1). e2e/landing-pictures.spec.ts takes them.
const PICTURES = {
  classes: [classesLight, classesDark],
  offline: [offlineLight, offlineDark],
  subject: [subjectLight, subjectDark],
  subjects: [subjectsLight, subjectsDark],
  swipe: [swipeLight, swipeDark],
  timetable: [timetableLight, timetableDark],
} as const;

export interface AppPictureProps {
  of: keyof typeof PICTURES;
  /** What it shows, for those who don't see it (PUB-N-010). */
  alt: string;
  /** On the screen as the page opens. The others wait until they are near (PERF-N-006). */
  first?: boolean;
}

/** In the theme of the device, as the rest of a page that is the same for everyone. */
export function AppPicture({ of, alt, first = false }: AppPictureProps) {
  const [light, dark] = PICTURES[of];
  const style = {
    '--blur-light': `url(${blurred[`${of}-light`]})`,
    '--blur-dark': `url(${blurred[`${of}-dark`]})`,
  } as CSSProperties;
  return (
    <picture>
      <source media="(prefers-color-scheme: dark)" srcSet={dark.src} />
      <img
        src={light.src}
        width={light.width}
        height={light.height}
        alt={alt}
        loading={first ? 'eager' : 'lazy'}
        decoding="async"
        className="landing-picture"
        style={style}
      />
    </picture>
  );
}
