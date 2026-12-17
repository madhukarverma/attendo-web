import { publicPageMetadata } from '../../../features/public-site';
import { placeholderPage } from '../../_components/placeholder';

// PUB-F-002: its own title, description, share image and canonical link (10.2). Its content,
// apps/web/CHANGELOG.md newest first (15.7 step 9), arrives in Stage 1 TG16.
export function generateMetadata() {
  return publicPageMetadata('changelog');
}

export default placeholderPage('publicSite.changelog.title');
