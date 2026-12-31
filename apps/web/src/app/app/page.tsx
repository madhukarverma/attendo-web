import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SemesterMoveCard } from '../../features/academics';
import { AttendanceCard } from '../../features/attendance';
import { ExamsCard, MascotLine, NextClassCard } from '../../features/calendar';
import { showsWelcome } from '../../lib/routing/welcome';
import { sheetCopy } from '../../lib/form-sheet/copy-server';
import { EditHome } from './_components/edit-home';
import { HomeCards } from './_components/home-cards';
import { HomeHeader } from './_components/home-header';
import { WelcomeCard } from './_components/welcome-card';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('home');
  return { title: t('title') };
}

// Home (spec 8.3): the greeting, a card for each feature as it arrives, and "Edit Home". After
// onboarding it also shows the one-time welcome card (8.2), and above the others the card that
// offers the next semester (ACAD-F-002). The page itself holds nothing of the student's but their
// ID (Stage 2 D3).
export default async function HomePage({ searchParams }: PageProps<'/app'>) {
  const [params, t, titles, sheet] = await Promise.all([
    searchParams,
    getTranslations('home'),
    getTranslations(),
    sheetCopy(),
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
        }}
        todaysLine={<MascotLine />}
      />
      {showsWelcome(params) && (
        <WelcomeCard
          title={t('welcome.title')}
          text={t('welcome.text')}
          dismissLabel={t('welcome.dismiss')}
        />
      )}
      <SemesterMoveCard />
      <HomeCards
        cards={{
          attendance: <AttendanceCard />,
          next_class: <NextClassCard />,
          exams: <ExamsCard />,
        }}
      />
      <EditHome
        copy={{
          ...sheet,
          open: t('edit.open'),
          lead: t('edit.lead'),
          show: t('edit.show'),
          showNamed: t('edit.showNamed', name),
          up: t('edit.up', name),
          down: t('edit.down', name),
          moved: t('edit.moved', { ...name, place: '{place}', count: '{count}' }),
        }}
        cards={[
          { id: 'attendance', name: titles('attendance.overview.title') },
          { id: 'next_class', name: titles('calendar.nextClass.title') },
          { id: 'exams', name: titles('calendar.exams.title') },
        ]}
      />
    </main>
  );
}
