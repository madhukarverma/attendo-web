import 'server-only';
import { getTranslations } from 'next-intl/server';
import { formatDate } from '../../../lib/dates';
import { TERMS_VERSION } from '../../../lib/legal';
import {
  readLegalDocument,
  type LegalBlock,
  type LegalDocumentName,
  type LegalInline,
} from '../legal-document';

// `/privacy` and `/terms` (PUB-F-002, PRV-P-001 to PRV-P-010): the templates in docs/legal/,
// rendered when the page is built, under the page's own h1 and the date of the version a sign-up
// accepts (TERMS_VERSION). Plain HTML: no script, and the text is never injected as HTML.

const LINK = 'font-semibold text-ink underline underline-offset-4';

/** A block's text, bold, code and links as plain HTML; the changelog page shows entries with it. */
export function Inline({ content }: { content: LegalInline[] }) {
  return content.map((part, index) => {
    const key = `${String(index)}-${part.kind}`;
    switch (part.kind) {
      case 'text':
        return <span key={key}>{part.text}</span>;
      case 'strong':
        return (
          <strong key={key} className="font-semibold text-ink">
            {part.text}
          </strong>
        );
      case 'code':
        return (
          <code key={key} className="font-mono">
            {part.text}
          </code>
        );
      case 'link':
        return (
          <a key={key} href={part.href} className={LINK}>
            {part.text}
          </a>
        );
    }
  });
}

function Block({ block }: { block: LegalBlock }) {
  switch (block.kind) {
    case 'heading':
      return block.level === 2 ? (
        <h2 id={block.id} className="mt-12 font-display text-h2">
          {block.text}
        </h2>
      ) : (
        <h3 id={block.id} className="mt-8 font-display text-h3">
          {block.text}
        </h3>
      );
    case 'paragraph':
      return (
        <p className="mt-3 text-ink-2">
          <Inline content={block.content} />
        </p>
      );
    case 'list':
      return (
        <ul className="mt-3 list-disc space-y-2 pl-6 text-ink-2">
          {block.items.map((item, index) => (
            <li key={index}>
              <Inline content={item} />
            </li>
          ))}
        </ul>
      );
  }
}

export async function LegalPage({ name }: { name: LegalDocumentName }) {
  const [t, document] = await Promise.all([getTranslations('publicSite'), readLegalDocument(name)]);
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <h1 className="font-display text-h1">{t(`${name}.title`)}</h1>
      <p className="mt-3 text-small text-ink-2">
        {t('legal.updated', { date: formatDate(new Date(TERMS_VERSION)) })}
      </p>
      <div className="max-w-[68ch]">
        {document.blocks.map((block, index) => (
          <Block key={index} block={block} />
        ))}
      </div>
    </main>
  );
}
