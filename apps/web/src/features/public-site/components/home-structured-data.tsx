import 'server-only';
import { getTranslations } from 'next-intl/server';
import { SITE_URL } from '../../../lib/site-url';
import { homeStructuredData } from '../structured-data';
import { JsonLd } from './json-ld';

/** `/`'s JSON-LD: WebSite, Organization and SoftwareApplication (PUB-N-004). */
export async function HomeStructuredData() {
  const [t, common] = await Promise.all([
    getTranslations('publicSite.home'),
    getTranslations('common'),
  ]);
  return (
    <JsonLd
      data={homeStructuredData(SITE_URL, {
        name: common('appName'),
        description: t('description'),
      })}
    />
  );
}
