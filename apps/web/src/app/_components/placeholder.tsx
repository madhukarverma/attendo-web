import type { Metadata } from 'next';
import type { MessageKeys, Messages, NestedKeyOf } from 'next-intl';
import { getTranslations } from 'next-intl/server';

/** A message key that ends in `.title`, for example `publicSite.about.title`. */
type TitleKey = Extract<MessageKeys<Messages, NestedKeyOf<Messages>>, `${string}.title`>;

/** The page body every Stage 0 placeholder shares: one h1 and a "coming soon" line. */
export async function PlaceholderMain({ title }: { title: string }) {
  const t = await getTranslations('common');
  return (
    <main id="main" className="mx-auto max-w-prose px-4 py-16">
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-balance">{title}</h1>
      <p className="mt-4 text-pretty">{t('comingSoon')}</p>
    </main>
  );
}

/** `export const generateMetadata = placeholderMetadata('auth.signIn.title');` */
export function placeholderMetadata(key: TitleKey) {
  return async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations();
    return { title: t(key) };
  };
}

/** `export default placeholderPage('auth.signIn.title');` */
export function placeholderPage(key: TitleKey) {
  return async function PlaceholderPage() {
    const t = await getTranslations();
    return <PlaceholderMain title={t(key)} />;
  };
}
