import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PlaceholderMain } from '../../../_components/placeholder';

// The settings sections in spec 8.12. Any other section is a 404.
const SECTIONS = [
  'profile',
  'academics',
  'appearance',
  'notifications',
  'calendar-sync',
  'privacy',
  'data',
  'feedback',
  'account',
  'about',
] as const;

type Section = (typeof SECTIONS)[number];

export const dynamicParams = false;

export function generateStaticParams() {
  return SECTIONS.map((section) => ({ section }));
}

function isSection(value: string): value is Section {
  return (SECTIONS as readonly string[]).includes(value);
}

async function sectionTitle(params: PageProps<'/app/settings/[section]'>['params']) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  const t = await getTranslations('settings.sections');
  return t(section);
}

export async function generateMetadata({
  params,
}: PageProps<'/app/settings/[section]'>): Promise<Metadata> {
  return { title: await sectionTitle(params) };
}

export default async function SettingsSectionPage({
  params,
}: PageProps<'/app/settings/[section]'>) {
  return <PlaceholderMain title={await sectionTitle(params)} />;
}
