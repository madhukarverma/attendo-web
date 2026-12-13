import { publicPageMetadata } from '../../../features/public-site';
import { placeholderPage } from '../../_components/placeholder';

// PUB-F-002: its own title, description, share image and canonical link (10.2). The page's
// content arrives in TG13 part 2 (help, about) and TG14 (privacy, terms).
export function generateMetadata() {
  return publicPageMetadata('changelog');
}

export default placeholderPage('publicSite.changelog.title');
