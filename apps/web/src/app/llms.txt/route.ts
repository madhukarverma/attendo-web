import { llmsText } from '../../features/public-site';

// /llms.txt (PUB-N-007): built once, at build time, from the public pages' own words.
export const dynamic = 'force-static';

export async function GET() {
  return new Response(await llmsText(), {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}
