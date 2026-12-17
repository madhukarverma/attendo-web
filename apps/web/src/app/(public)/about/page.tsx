import { AboutPage, publicPageMetadata } from '../../../features/public-site';

// PUB-F-002: the about page, with its own title, description, share image and canonical (10.2).
export function generateMetadata() {
  return publicPageMetadata('about');
}

export default AboutPage;
