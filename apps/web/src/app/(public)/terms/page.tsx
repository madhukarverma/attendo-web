import { LegalPage, publicPageMetadata } from '../../../features/public-site';

// PUB-F-002: the terms of use, from docs/legal/terms.md (spec 10.1), with its own title,
// description, share image and canonical link (10.2).
export function generateMetadata() {
  return publicPageMetadata('terms');
}

export default function TermsPage() {
  return <LegalPage name="terms" />;
}
