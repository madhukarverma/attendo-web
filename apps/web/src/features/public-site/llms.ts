import 'server-only';
import { getTranslations } from 'next-intl/server';
import { siteHref } from '../../lib/site-url';
import { PUBLIC_PAGES } from './pages';

// /llms.txt (PUB-N-007, llmstxt.org): what Attendo is and its public pages, each with the same
// title and description its own page carries. /llms-full.txt joins with the help content.

export async function llmsText(): Promise<string> {
  const [t, common] = await Promise.all([getTranslations('publicSite'), getTranslations('common')]);
  const pages = PUBLIC_PAGES.map(
    (page) =>
      `- [${t(`${page.key}.title`)}](${siteHref(page.path)}): ${t(`${page.key}.description`)}`,
  );
  return [
    `# ${common('appName')}`,
    '',
    `> ${t('home.description')}`,
    '',
    common('description'),
    '',
    '## Pages',
    '',
    ...pages,
    '',
  ].join('\n');
}
