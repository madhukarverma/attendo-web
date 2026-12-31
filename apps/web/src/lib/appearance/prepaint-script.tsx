import 'server-only';
import { headers } from 'next/headers';
import { PREPAINT_SCRIPT } from './appearance';

// The pre-paint script (SET-F-010, SET-F-030): sets the stored theme and motion on <html> before
// the page paints, so a reload never flashes the wrong theme. Only in pages that render per
// request, where the proxy's nonce lets it run (SEC-S-028); static public pages follow the device.
// Its text is a constant, never user input. `student`, on the app's pages, is their ID: Home's cards
// are placed only by a copy that is theirs (home-layout.ts).

export async function PrepaintScript({ student }: { student?: string }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    // The browser hides the nonce after it runs, so React sees a different one when it hydrates.
    <script nonce={nonce} data-student={student} suppressHydrationWarning>
      {PREPAINT_SCRIPT}
    </script>
  );
}
