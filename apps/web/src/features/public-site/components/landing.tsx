import 'server-only';
import { StaticChip } from '@attendo/ui/components/chip';
import { Mascot, type MascotKind, type MascotMood } from '@attendo/ui/components/mascot';
import type { Route } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AppPicture } from './app-picture';

// The landing page `/` (PUB-F-001, 10.1): the hero with its one h1, "How it works" in three
// steps, the feature sections (alternating sides, not an icon grid), the privacy promise and a
// final call to action. The hero, the steps and the sections about what exists show the app itself;
// the sections of later stages say that they come later, and keep a mascot, a decorative drawing
// hidden from screen readers (PUB-N-010), until their screens exist. Everything here is static HTML
// (PUB-N-009) with no JavaScript of its own.

const STEPS = [
  { key: 'subjects', picture: 'subjects' },
  { key: 'mark', picture: 'swipe' },
  { key: 'see', picture: 'subject' },
] as const;

const FEATURES = [
  {
    key: 'groups',
    art: [
      ['phosphate', 'happy'],
      ['base', 'happy'],
      ['pentose', 'happy'],
    ],
  },
  { key: 'timetable', art: null },
  { key: 'tasks', art: [['base', 'happy']] },
  { key: 'grades', art: [['pentose', 'happy']] },
  { key: 'offline', art: null },
] as const satisfies readonly {
  key: string;
  /** Null once the feature is there: the app itself is shown, in the picture of the same name. */
  art: readonly (readonly [MascotKind, MascotMood])[] | null;
}[];

function ButtonLink({
  href,
  variant,
  children,
}: {
  href: Route;
  variant: 'primary' | 'secondary';
  children: string;
}) {
  return (
    <Link href={href} className={`ui-button ui-button--${variant}`}>
      <span className="ui-button__label">{children}</span>
    </Link>
  );
}

export async function Landing() {
  const t = await getTranslations('publicSite.home');
  return (
    <main id="main">
      <section aria-labelledby="hero-title" className="landing-dots">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-12 md:grid-cols-[1.2fr_1fr] md:py-16">
          <div>
            <h1 id="hero-title" className="font-display text-display">
              {t('hero.title')}
            </h1>
            <p className="mt-6 max-w-[40ch] text-ink-2">{t('hero.lead')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/sign-up" variant="primary">
                {t('hero.start')}
              </ButtonLink>
              <ButtonLink href="/sign-in" variant="secondary">
                {t('hero.signIn')}
              </ButtonLink>
            </div>
          </div>
          <div className="landing-phone mx-auto w-full max-w-[18rem]">
            <AppPicture of="classes" alt={t('hero.picture')} first />
          </div>
        </div>
      </section>

      <section aria-labelledby="how-title" className="mx-auto max-w-6xl px-4 py-16">
        <h2 id="how-title" className="font-display text-h1">
          {t('how.title')}
        </h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.key} className="ui-card flex flex-col gap-3">
              <span className="landing-step font-display" aria-hidden="true">
                {index + 1}
              </span>
              <h3 className="font-display text-h3">{t(`how.steps.${step.key}.title`)}</h3>
              <p className="text-ink-2">{t(`how.steps.${step.key}.text`)}</p>
              <div className="landing-crop mx-auto mt-auto w-full max-w-[22rem]">
                <AppPicture of={step.picture} alt={t(`how.steps.${step.key}.picture`)} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="features-title" className="mx-auto max-w-6xl px-4 py-16">
        <h2 id="features-title" className="font-display text-h1">
          {t('features.title')}
        </h2>
        <div className="mt-8 flex flex-col gap-12">
          {FEATURES.map((feature, index) => (
            <section
              key={feature.key}
              aria-labelledby={`feature-${feature.key}`}
              className="grid items-center gap-6 md:grid-cols-2 md:gap-12"
            >
              <div className={index % 2 === 1 ? 'md:order-2' : undefined}>
                <h3 id={`feature-${feature.key}`} className="font-display text-h2">
                  {t(`features.${feature.key}.title`)}
                </h3>
                <p className="mt-3 max-w-[44ch] text-ink-2">{t(`features.${feature.key}.text`)}</p>
                {feature.art === null ? null : (
                  <p className="mt-3">
                    <StaticChip>{t('features.later')}</StaticChip>
                  </p>
                )}
              </div>
              {feature.art === null ? (
                <div className="landing-art overflow-hidden px-8 pt-8">
                  <div className="landing-phone landing-phone--top mx-auto max-w-[18rem]">
                    <AppPicture of={feature.key} alt={t(`features.${feature.key}.picture`)} />
                  </div>
                </div>
              ) : (
                <div
                  className="landing-art flex min-h-[12rem] flex-wrap items-center justify-center gap-4 p-8"
                  aria-hidden="true"
                >
                  {feature.art.map(([kind, mood]) => (
                    <Mascot key={`${kind}-${mood}`} kind={kind} mood={mood} size={80} />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      </section>

      <section aria-labelledby="privacy-title" className="mx-auto max-w-6xl px-4 py-16">
        <div className="ui-card flex flex-col gap-3 md:p-8">
          <h2 id="privacy-title" className="font-display text-h2">
            {t('privacy.title')}
          </h2>
          <p className="max-w-[52ch] text-ink-2">{t('privacy.text')}</p>
          <p>
            <Link href="/privacy" className="font-semibold underline underline-offset-4">
              {t('privacy.link')}
            </Link>
          </p>
        </div>
      </section>

      <section
        aria-labelledby="final-title"
        className="mx-auto max-w-6xl px-4 pt-8 pb-16 text-center"
      >
        <h2 id="final-title" className="font-display text-h1">
          {t('final.title')}
        </h2>
        <p className="mt-4 text-ink-2">{t('final.text')}</p>
        <div className="mt-8 flex justify-center">
          <ButtonLink href="/sign-up" variant="primary">
            {t('final.start')}
          </ButtonLink>
        </div>
      </section>
    </main>
  );
}
