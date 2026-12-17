import type { Metadata } from 'next';
import { placeholderMetadata, placeholderPage } from '../../_components/placeholder';

// The page the app shows with no connection (Stage 2's service worker): never in search results.
export async function generateMetadata(): Promise<Metadata> {
  const metadata = await placeholderMetadata('publicSite.offline.title')();
  return { ...metadata, robots: { index: false } };
}

export default placeholderPage('publicSite.offline.title');
