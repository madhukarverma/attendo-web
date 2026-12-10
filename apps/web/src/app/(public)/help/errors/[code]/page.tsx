import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PlaceholderMain } from '../../../../_components/placeholder';

// Error codes look like AUTH-101 (spec 17). Anything else is a 404, and only a valid code is
// shown back on the page.
const ERROR_CODE = /^[A-Z]{2,6}-\d{3}$/;

async function errorCode(params: PageProps<'/help/errors/[code]'>['params']) {
  const { code } = await params;
  if (!ERROR_CODE.test(code)) notFound();
  return code;
}

export async function generateMetadata({
  params,
}: PageProps<'/help/errors/[code]'>): Promise<Metadata> {
  const code = await errorCode(params);
  const t = await getTranslations('publicSite.helpError');
  return { title: t('title', { code }) };
}

export default async function HelpErrorPage({ params }: PageProps<'/help/errors/[code]'>) {
  const code = await errorCode(params);
  const t = await getTranslations('publicSite.helpError');
  return <PlaceholderMain title={t('title', { code })} />;
}
