import { getTranslations } from 'next-intl/server';
import { showsWelcome } from '../../lib/routing/welcome';
import { SoonMain, soonMetadata } from './_components/soon-page';
import { WelcomeCard } from './_components/welcome-card';

export const generateMetadata = soonMetadata('home');

// Home (spec 8.3 arrives in Stage 2). After onboarding it shows the one-time welcome card (8.2).
export default async function HomePage({ searchParams }: PageProps<'/app'>) {
  const welcome = showsWelcome(await searchParams);
  const t = await getTranslations('home.welcome');
  return (
    <SoonMain page="home">
      {welcome && <WelcomeCard title={t('title')} text={t('text')} dismissLabel={t('dismiss')} />}
    </SoonMain>
  );
}
