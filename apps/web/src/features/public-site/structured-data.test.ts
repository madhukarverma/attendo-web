import { describe, expect, it } from 'vitest';
import { serializeJsonLd } from './components/json-ld';
import { faqStructuredData, homeStructuredData } from './structured-data';

const site = new URL('https://attendo.example');

describe('PUB-N-004 the home page structured data', () => {
  it('PUB-N-004 names the site, the organisation and a free educational app', () => {
    const data = homeStructuredData(site, { name: 'Attendo', description: 'What it does.' });
    const types = data['@graph'].map((node) => node['@type']);
    expect(types).toEqual(['WebSite', 'Organization', 'SoftwareApplication']);
    expect(data['@graph'][2]).toMatchObject({
      applicationCategory: 'EducationalApplication',
      url: 'https://attendo.example/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      publisher: { '@id': 'https://attendo.example/#organization' },
    });
    expect(data['@graph'][1]).toMatchObject({ logo: 'https://attendo.example/icons/icon-512.png' });
  });

  it('SEC-S-009 the JSON-LD text never holds a "<", so it cannot close its script element', () => {
    const text = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
    expect(text).not.toContain('<');
    expect(JSON.parse(text)).toEqual({ name: '</script><script>alert(1)</script>' });
  });
});

describe('PUB-N-004 the help page structured data', () => {
  it('PUB-N-004 is a FAQPage with each question and its plain-text answer', () => {
    const data = faqStructuredData(new URL('/help', site), [
      { question: 'Who is it for?', answer: 'Students.' },
      { question: 'Is it free?', answer: 'Yes.' },
    ]);
    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      url: 'https://attendo.example/help',
      inLanguage: 'en-IN',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Who is it for?',
          acceptedAnswer: { '@type': 'Answer', text: 'Students.' },
        },
        {
          '@type': 'Question',
          name: 'Is it free?',
          acceptedAnswer: { '@type': 'Answer', text: 'Yes.' },
        },
      ],
    });
  });
});
