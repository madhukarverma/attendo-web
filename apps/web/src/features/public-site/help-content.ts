import 'server-only';
import { getMessages, getTranslations } from 'next-intl/server';
import { ERROR_CODES, type ErrorCode } from '../../lib/errors';
import type { HelpTopicView } from './components/help-center';

// The help page's content (PUB-F-002), from en.json through next-intl on the server: the questions
// by topic (publicSite.help.topics, the whole branch from getMessages, since typed keys can't hand
// one over; they are plain text, with no placeholders) and every error code in use with its
// message (spec 17). The page, its FAQPage JSON-LD and /llms-full.txt all read this, so they never
// drift.

interface HelpErrorEntry {
  code: ErrorCode;
  message: string;
}

export interface HelpContent {
  topics: HelpTopicView[];
  errors: HelpErrorEntry[];
}

/** `signUp` becomes `sign-up`, for the questions' anchors such as #help-start-sign-up. */
function kebab(key: string): string {
  return key.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);
}

export async function helpContent(): Promise<HelpContent> {
  const [messages, t, errors] = await Promise.all([
    getMessages(),
    getTranslations('publicSite.help'),
    getTranslations('errors'),
  ]);
  // A message with a placeholder (AUTH-109's date) reads naturally with a stand-in.
  const date = t('errors.date');
  return {
    topics: Object.entries(messages.publicSite.help.topics).map(([topicKey, topic]) => ({
      id: `help-${kebab(topicKey)}`,
      title: topic.title,
      questions: Object.entries(topic.questions).map(([questionKey, entry]) => ({
        id: `help-${kebab(topicKey)}-${kebab(questionKey)}`,
        question: entry.question,
        answer: entry.answer,
      })),
    })),
    errors: ERROR_CODES.map((code) => ({ code, message: errors(code, { date }) })),
  };
}

/** Every question with its answer, in page order. */
export function helpQuestions(content: HelpContent) {
  return content.topics.flatMap((topic) => topic.questions);
}
