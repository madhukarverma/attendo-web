// Structured data (PUB-N-004). For `/`: the site, the organisation behind it, and the app itself
// (free, an educational web app), as one JSON-LD block with an @graph, so the three refer to each
// other by @id. For `/help`: a FAQPage.

export interface HomeCopy {
  name: string;
  description: string;
}

export function homeStructuredData(site: URL, copy: HomeCopy) {
  const home = new URL('/', site).toString();
  const organization = `${home}#organization`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${home}#website`,
        url: home,
        name: copy.name,
        description: copy.description,
        inLanguage: 'en-IN',
        publisher: { '@id': organization },
      },
      {
        '@type': 'Organization',
        '@id': organization,
        name: copy.name,
        url: home,
        logo: new URL('/icons/icon-512.png', site).toString(),
      },
      {
        '@type': 'SoftwareApplication',
        name: copy.name,
        url: home,
        description: copy.description,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        publisher: { '@id': organization },
      },
    ],
  };
}

export interface FaqEntry {
  question: string;
  answer: string;
}

/** `/help`'s JSON-LD (PUB-N-004): a FAQPage with each question and its answer as plain text. */
export function faqStructuredData(page: URL, entries: readonly FaqEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url: page.toString(),
    inLanguage: 'en-IN',
    mainEntity: entries.map((entry) => ({
      '@type': 'Question',
      name: entry.question,
      acceptedAnswer: { '@type': 'Answer', text: entry.answer },
    })),
  };
}
