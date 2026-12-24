import type { ReactNode } from 'react';
import { errorCopy, SiteFooter, SiteHeader } from '../../features/public-site';
import { ErrorCopyProvider } from '../../lib/error-copy';

// The public pages (10.1): the wordmark header, the page, the footer. The error screen's
// words come from here, since an error boundary can't read them on the server.
export default async function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <ErrorCopyProvider copy={await errorCopy()}>
      <SiteHeader />
      {children}
      <SiteFooter />
    </ErrorCopyProvider>
  );
}
