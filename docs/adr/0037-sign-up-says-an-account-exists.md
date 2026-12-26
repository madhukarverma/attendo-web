# ADR-0037: Sign-up says when an email already has an account

- Status: Accepted
- Date: 2026-12-26

## Context

Supabase Auth gives one email one account: the database refuses a second one, and a Google sign-in
whose address has a confirmed account opens that account (AUTH-F-007). Attendo's sign-up kept quiet
about it (AUTH-F-008, ADR-0006): an address with an account got the same "Check your inbox" as a new
one, though no email was coming. On 26 Dec 2026 the Owner, whose account was made with Google,
signed up by email with the same address on the real site and waited for a mail. They asked for the
create account page to say so, and for every edge case to be covered, and accepted what that gives
away: anyone who types an address there can learn whether it has an account.

The silence kept less than it seemed to: a script can ask Supabase Auth the same thing with the
site's public key, and is told (threat model, accepted risks).

Trying each state of an address against a local Supabase Auth showed one more trap. An address that
signs up again before its email is confirmed gets a fresh link, and Supabase drops the second
sign-up's password without a word: the first one stays. A student who changed their mind couldn't
sign in with the password they typed last. And whoever signed a classmate's address up first would
keep a working password to the account that the classmate then confirms.

## Decision

- `/sign-up` says "An account with this email already exists." (AUTH-110) and gives the ways in:
  sign in with Google or a password, or set a password by email, which works for an account made
  with Google too. Supabase doesn't say how an account was made, so the note names every way, to
  everyone.
- `/verify-email` opens only when a mail was sent. When none could be, the form says so: SYS-429
  when the hour's mails are used up, SYS-500 when sending failed. Both name Google, which works
  without a mail.
- An address still waiting to be confirmed gets its fresh link, and `/verify-email` says that it
  signed up before and that only the newest link works.
- A confirm link that may bring an older password than the one typed last ends that password at
  once: the callback puts one in its place that nobody knows, which also ends every other session,
  and the student chooses theirs on `/reset-password`.
- To tell when that is, each sign-up gets a random mark, kept with the account
  (`user_metadata.sign_up`) and in a cookie of the browser (`attendo-sign-up`, `HttpOnly`, sent
  only to `/auth/callback`, gone once a confirm link has worked or after a day). The link goes
  straight on when the two agree, or, in a browser without a mark, when the account never got a
  second mail.
- A second sign-up tries its password on the waiting account, since Supabase then says whether it is
  the one it keeps. If it is, nothing was dropped, and the browser keeps the account's own mark. If
  not, the browser keeps a mark that the account lacks. Within a minute of the last mail Supabase
  sends no other, so nothing could tell later: the same password leads to the mail on its way, and
  another one is refused (SYS-429).
- Sign-in, "Forgot password" and "Resend email" still answer alike for every address, since Supabase
  gives them nothing to go by. Their words cover both cases: a wrong password also names Google, and
  "Resend email" says that a confirmed address gets no email.
- Turnstile and the limits stay: 60 sign-ups an hour per network and 3 per address (ADR-0034), which
  now also limit how often anyone can ask.

The Owner approved the first three points on 26 Dec 2026 ("yes implement this"), with a Google
sign-in opening the account that a password made. The next three close the trap found while building
them; they are the Agent's.

## Consequences

- No one waits for an email that isn't coming, and no old password outlives a confirm link that may
  have been a later sign-up's.
- One case can't be told: a student signs up on two devices with two passwords and opens the second
  mail on the first one, whose mark is the account's. A resent mail looks the same to Supabase and
  to Attendo, so the first password stays. "Forgot password" is the way on, and nobody else gains
  by it.
- Someone can find out whether an address has an Attendo account, a few addresses at a time.
- A student chooses the password once more after signing up twice with two passwords, and also when
  they open a second mail ("Resend email", or the one that sign-in sends) in a browser that they
  didn't sign up in, as some mail apps have, or that someone else has signed up in since.
- A first mail that its receiver didn't ask for still confirms the account with the password of
  whoever signed the address up, as on most sites. The mail says to ignore it (threat model).
- The name and the consent of the first sign-up stay with the account. The name can be changed once
  Settings › Profile is there (Stage 8).
- Other spellings of one inbox, such as `a.b@gmail.com` and `ab+x@gmail.com`, are other addresses,
  to Supabase and to Attendo.
- One more cookie, named in the privacy policy.

## Alternatives considered

- Keep the silence, and say on "Check your email" that an account may exist: the Owner's choice was
  to say it where the address is typed.
- Say which way the account was made: only the service-role key can read that, and rule 4 of spec
  0.4 keeps it to internal jobs; or a database function that anyone could call past Turnstile.
- Choose the password only after the email is confirmed, for everyone: the simplest rule, and one
  more step for every student instead of a few.
- Ask for the password again in every other browser: it would also cover the mail nobody asked for,
  but many mail apps open links in a browser of their own, so many students would be asked.
- Refuse Google for an address that has a password: the student has just proved the address is
  theirs.
