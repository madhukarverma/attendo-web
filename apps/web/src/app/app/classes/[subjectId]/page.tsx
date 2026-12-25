import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SubjectScreen } from '../../../../features/attendance';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('attendance.subject');
  return { title: t('title') };
}

export default function SubjectPage() {
  return <SubjectScreen />;
}
