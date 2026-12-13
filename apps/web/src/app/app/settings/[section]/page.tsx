import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { AcademicsScreen } from '../../../../features/academics';
import {
  AccountScreen,
  AppearanceScreen,
  isSection,
  SECTIONS,
  SectionScreen,
  SectionSoon,
  type Section,
} from '../../../../features/settings';

// The settings sections in spec 8.12. Any other section is a 404; one still to come says so.
// Academics (ONB-F-006) comes from its own module, inside the settings section's page.

export const dynamicParams = false;

export function generateStaticParams() {
  return SECTIONS.map((section) => ({ section }));
}

async function sectionFrom(params: PageProps<'/app/settings/[section]'>['params']) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  return section;
}

export async function generateMetadata({
  params,
}: PageProps<'/app/settings/[section]'>): Promise<Metadata> {
  const section = await sectionFrom(params);
  const t = await getTranslations('settings.sections');
  return { title: t(section) };
}

function SectionPage({ section }: { section: Section }) {
  if (section === 'academics') {
    return (
      <SectionScreen section="academics">
        <AcademicsScreen />
      </SectionScreen>
    );
  }
  if (section === 'appearance') return <AppearanceScreen />;
  if (section === 'account') return <AccountScreen />;
  return <SectionSoon section={section} />;
}

export default async function SettingsSectionPage({
  params,
}: PageProps<'/app/settings/[section]'>) {
  return <SectionPage section={await sectionFrom(params)} />;
}
