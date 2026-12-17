import { LegalPage, publicPageMetadata } from '../../../features/public-site';

// PUB-F-002: the privacy policy, from docs/legal/privacy.md (spec 10.1), with its own title,
// description, share image and canonical link (10.2).
export function generateMetadata() {
  return publicPageMetadata('privacy');
}

export default function PrivacyPage() {
  return <LegalPage name="privacy" />;
}
