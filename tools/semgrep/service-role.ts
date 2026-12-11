// Semgrep test cases for service-role.yml (`semgrep --test tools/semgrep`). Not compiled or linted.
declare const serverEnv: Record<string, string>;
declare function createClient(url: string, key: string): unknown;

// ruleid: attendo-service-role-only-in-internal
createClient('https://x.supabase.co', serverEnv.SUPABASE_SERVICE_ROLE_KEY);

// ruleid: attendo-service-role-only-in-internal
const key = process.env['SUPABASE_SERVICE_ROLE_KEY'];

// ok: attendo-service-role-only-in-internal
createClient('https://x.supabase.co', serverEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY);
