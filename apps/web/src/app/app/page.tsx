import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SemesterMoveCard } from '../../features/academics';
import { AttendanceCard } from '../../features/attendance';
import { showsWelcome } from '../../lib/routing/welcome';
import { HomeCards } from './_components/home-cards';
import { HomeHeader } from './_components/home-header';
import { WelcomeCard } from './_components/welcome-card';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('home');
  return { title: t('title') };
}

// Home (spec 8.3): the greeting, and a card for each feature as it arrives. After onboarding it
// also shows the one-time welcome card (8.2), and above the others the card that offers the next
// semester (ACAD-F-002). The page itself holds nothing of the student's but their ID (Stage 2 D3).
export default async function HomePage({ searchParams }: PageProps<'/app'>) {
  const [params, t, classes] = await Promise.all([
    searchParams,
    getTranslations('home'),
    getTranslations('attendance.classes'),
  ]);
  const name = { name: '{name}' };
  return (
    <main
      id="main"
      className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pt-4 pb-16 sm:gap-6 sm:pt-6"
    >
      <HomeHeader
        copy={{
          greetings: {
            unknown: t('greeting.unknown'),
            morning: t('greeting.morning', name),
            afternoon: t('greeting.afternoon', name),
            evening: t('greeting.evening', name),
            hi: t('greeting.hi', name),
          },
          weekend: classes('weekend'),
        }}
      />
      {showsWelcome(params) && (
        <WelcomeCard
          title={t('welcome.title')}
          text={t('welcome.text')}
          dismissLabel={t('welcome.dismiss')}
        />
      )}
      <SemesterMoveCard />
      <HomeCards cards={{ attendance: <AttendanceCard /> }} />
    </main>
  );
}
