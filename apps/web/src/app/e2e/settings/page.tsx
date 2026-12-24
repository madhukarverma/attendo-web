import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { AcademicsView } from '../../../features/academics';
import {
  AccountScreen,
  AppearanceScreen,
  SectionScreen,
  SettingsScreen,
} from '../../../features/settings';
import { inE2eRun } from '../../../lib/e2e';
import { PrepaintScript } from '../../../lib/appearance/prepaint-script';
import { AppFrame } from '../../app/_components/app-shell';
import { shellCopy } from '../../app/_components/shell-copy-server';
import { E2E_ACADEMICS } from './academics-data';
import { E2E_USER } from './e2e-user';

// The settings screens for Playwright (Stage 1 TG12's proof: theme and motion kept over a reload,
// reduced motion, sign-out's warning, Academics' subjects) for a made-up user, whose session the
// tests make up too (e2e/made-up-student.ts). A 404 everywhere but the Playwright server
// (lib/e2e.ts). `?section=academics|appearance|account`, else the settings list. Saves land in the
// made-up user's device database and no server takes their pushes, so changes stay queued
// (sign-out's SYNC-205 warning needs that); Academics reads made-up data (academics-data.ts).
// journey-academics.spec.ts runs the real section for a seeded student, with the server.

const SECTIONS = ['academics', 'appearance', 'account'] as const;
type HarnessSection = (typeof SECTIONS)[number];

function isHarnessSection(value: unknown): value is HarnessSection {
  return typeof value === 'string' && (SECTIONS as readonly string[]).includes(value);
}

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function SettingsHarness({ searchParams }: PageProps<'/e2e/settings'>) {
  await connection();
  if (!inE2eRun()) notFound();
  const { section: asked } = await searchParams;
  const section = isHarnessSection(asked) ? asked : null;
  const screen =
    section === 'academics' ? (
      <SectionScreen section="academics">
        <AcademicsView data={E2E_ACADEMICS} />
      </SectionScreen>
    ) : section === 'appearance' ? (
      <AppearanceScreen />
    ) : section === 'account' ? (
      <AccountScreen />
    ) : (
      <SettingsScreen />
    );
  const pathname = section === null ? '/app/settings' : `/app/settings/${section}`;
  return (
    <>
      <PrepaintScript />
      <AppFrame userId={E2E_USER} copy={await shellCopy()} pathname={pathname}>
        {screen}
      </AppFrame>
    </>
  );
}
