import 'server-only';
import { getTranslations } from 'next-intl/server';
import { siteHref } from '../../lib/site-url';
import { helpContent } from './help-content';
import { PUBLIC_PAGES } from './pages';

// /llms.txt and /llms-full.txt (PUB-N-007, llmstxt.org). The short file says what Attendo is and
// lists its public pages, each with the same title and description its own page carries, then
// points to the full file; the full file adds the help page's questions and answers by topic and
// every error code with its message, from the same content the help page shows.

async function llmsLines(): Promise<string[]> {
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
  ];
}

export async function llmsText(): Promise<string> {
  const t = await getTranslations('publicSite.llms');
  return [
    ...(await llmsLines()),
    '## Optional',
    '',
    `- [llms-full.txt](${siteHref('/llms-full.txt')}): ${t('full')}`,
    '',
  ].join('\n');
}

export async function llmsFullText(): Promise<string> {
  const [t, content] = await Promise.all([getTranslations('publicSite.help'), helpContent()]);
  const topics = content.topics.flatMap((topic) => [
    `### ${topic.title}`,
    '',
    ...topic.questions.flatMap((entry) => [`#### ${entry.question}`, '', entry.answer, '']),
  ]);
  const errors = content.errors.map(({ code, message }) => `- ${code}: ${message}`);
  return [
    ...(await llmsLines()),
    `## ${t('title')}`,
    '',
    ...topics,
    `## ${t('errors.title')}`,
    '',
    t('errors.text'),
    '',
    ...errors,
    '',
  ].join('\n');
}
