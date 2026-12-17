import { llmsFullText } from '../../features/public-site';

// /llms-full.txt (PUB-N-007): /llms.txt plus the help page's content, built once at build time.
export const dynamic = 'force-static';

export async function GET() {
  return new Response(await llmsFullText(), {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}
