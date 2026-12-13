import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

// The public pages' footer (10.1): About, Privacy, Terms, Help and What's new. The Status link
// joins when the UptimeRobot status page exists (an Owner step, STATUS.md).

const LINKS = [
  { key: 'about', href: '/about' },
  { key: 'privacy', href: '/privacy' },
  { key: 'terms', href: '/terms' },
  { key: 'help', href: '/help' },
  { key: 'changelog', href: '/changelog' },
] as const;

export async function SiteFooter() {
  const t = await getTranslations('publicSite.footer');
  return (
    <footer className="border-t-2 border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 md:flex-row md:items-center md:justify-between">
        <nav aria-label={t('label')}>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LINKS.map((link) => (
              <li key={link.key}>
                <Link href={link.href} className="underline-offset-4 hover:underline">
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="text-small text-ink-2">{t('note')}</p>
      </div>
    </footer>
  );
}
