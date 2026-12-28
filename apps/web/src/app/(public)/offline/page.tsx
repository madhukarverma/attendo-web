import type { Metadata } from 'next';
import { OfflinePage } from '../../../features/public-site';
import { placeholderMetadata } from '../../_components/placeholder';

// What the service worker (4.8) shows for a page that it can't get: never in search results.
export async function generateMetadata(): Promise<Metadata> {
  const metadata = await placeholderMetadata('publicSite.offline.title')();
  return { ...metadata, robots: { index: false } };
}

export default OfflinePage;
