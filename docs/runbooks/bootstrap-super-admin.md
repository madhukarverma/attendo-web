# Runbook: bootstrap the first super admin

Spec section 7. Nobody can grant the first platform role from the app, because granting needs a
role. The Owner runs one statement in the Supabase SQL editor, once for each project (staging,
then production). Every later grant goes through Console > Users.

- Who: the Owner only.
- When: once per Supabase project, after Stage 4's migrations are applied there, and again only
  if every super admin of that project has lost access.
- Time: about 10 minutes, including the authenticator set-up.
- Never: put this statement in a migration, a seed file or a script (SEC-S-020), or run it for
  anyone but yourself.

## Before you start

1. Sign up in the app on that environment with your own account, the normal way (email or
   Google), and finish onboarding. Use the address you'll use for staff work.
2. Have an authenticator app ready on your phone (Google Authenticator, Microsoft Authenticator,
   1Password or similar). A second device is a good idea: Supabase has no recovery codes.

## Steps

1. Open the Supabase dashboard, pick the project (`attendo-staging` first), and go to
   **SQL Editor > New query**.
2. Find your user id. Run this, with your own email address:

   ```sql
   select id, email, created_at from auth.users where email = '<your email>';
   ```

   Check that exactly one row comes back and that it's your account. Copy the `id`.
3. Grant the role and record it in the audit log, in one transaction. Put your id in all four
   places:

   ```sql
   begin;
   insert into platform_roles (user_id, role, granted_by)
   values ('<your user id>', 'super_admin', '<your user id>');
   insert into audit_log (actor_id, action, target_type, target_id, metadata)
   values ('<your user id>', 'platform_role.bootstrap', 'profile', '<your user id>',
           '{"role": "super_admin"}');
   commit;
   ```

4. Check it:

   ```sql
   select user_id, role, granted_by, granted_at from platform_roles;
   ```

   You should see one row: your id, `super_admin`.
5. In the app, sign out and sign in again, then open `/console`.
   - The console asks you to set up two-step sign-in. Scan the QR code with your authenticator
     app (or type the secret it shows), then enter the 6-digit code.
   - Add a second authenticator (another device) from the same page if you can.
   - The console opens with every section your role allows.
6. Repeat steps 1 to 5 on the production project (`attendo-prod`).

## If something goes wrong

| Problem | What to do |
|---|---|
| The `select` returns no row | You haven't signed up on this environment yet, or the email is different. Sign up first. |
| `insert` fails with a duplicate key | You already have the role. Skip to step 4. |
| `insert` fails because `platform_roles` doesn't exist | Stage 4 isn't deployed to this project yet. Wait for the release. |
| `/console` shows a 404 | Sign out and in again so the app reads your new role. |
| Lost your authenticator, and you're the only super admin | Remove your factor in the dashboard (**Authentication > Users > your user > Multi-factor**), sign in, and enrol again. |

## Undo

To take the role away again (for example, it was granted to the wrong account), run in the SQL
editor:

```sql
begin;
delete from platform_roles where user_id = '<user id>' and role = 'super_admin';
insert into audit_log (actor_id, action, target_type, target_id, metadata)
values ('<your user id>', 'platform_role.revoke', 'profile', '<user id>',
        '{"role": "super_admin", "via": "sql_editor"}');
commit;
```

Once a super admin exists, use Console > Users instead: it refuses to remove the last super
admin (CON-953), so the console can't lock everyone out.
