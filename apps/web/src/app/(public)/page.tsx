import { HomeStructuredData, Landing, publicPageMetadata } from '../../features/public-site';

// `/` (PUB-F-001): the landing page, with its JSON-LD (PUB-N-004). Rendered at build time, so
// view-source shows the whole page (PUB-N-009).
export function generateMetadata() {
  return publicPageMetadata('home');
}

export default function HomePage() {
  return (
    <>
      <HomeStructuredData />
      <Landing />
    </>
  );
}
