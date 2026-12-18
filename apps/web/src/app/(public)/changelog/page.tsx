import { ChangelogPage, publicPageMetadata } from '../../../features/public-site';

// PUB-F-002: every release in apps/web/CHANGELOG.md, newest first (15.7 step 9), with its own
// title, description, share image and canonical link (10.2).
export function generateMetadata() {
  return publicPageMetadata('changelog');
}

export default function Changelog() {
  return <ChangelogPage />;
}
