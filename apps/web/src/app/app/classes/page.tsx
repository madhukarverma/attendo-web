import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ClassesScreen } from '../../../features/attendance';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('attendance.classes');
  return { title: t('title') };
}

export default function ClassesPage() {
  return <ClassesScreen />;
}
