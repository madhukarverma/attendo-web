import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { NotFoundScreen } from '../features/public-site';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('notFound');
  return { title: t('title') };
}

// Every unknown path (spec 4.3, PUB-F-002, journey 15).
export default function NotFound() {
  return <NotFoundScreen />;
}
