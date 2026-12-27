# Privacy policy

Attendo is a free attendance tracker for students. This policy says what it collects, why, where
it is kept, for how long, and how you can see, correct, export or delete it. India's Digital
Personal Data Protection Act, 2023 (the DPDP Act) applies.

## Who runs Attendo

Attendo is built and run by its owner ("we" in this policy), independently of NIT Trichy. We
decide how your data is used, so under the DPDP Act we are its data fiduciary. We don't share your
data with the college.

## The short version

- Attendo collects only what its features need. It never asks for your phone number, date of
  birth, location or contacts.
- Your data is used only to run Attendo for you. **No ads, no selling of data, no profiling for
  anyone else.**
- What you save is stored in Mumbai, India, with encrypted backups on GitHub. The services that
  help us are listed below.
- Attendo is only for people aged 18 or older.
- You can see and correct your data, and delete your account and everything in it, as
  [your rights](#your-rights) explain.

## What Attendo collects, and why

**Your account.** Your email address and a password, so you can sign in. The password is stored
only as a hash, a scrambled form that no one can read back. If you sign in with Google, Google
shares your name, email address and profile photo with Attendo instead, and no password is stored.
We also record when you confirmed that you are 18 or older and which version of the terms and this
policy you accepted.

**Your profile.** A display name of your choice, your college, programme and semester, a friend
code made up for you, and your sharing choices. A profile photo too, if you add one.

**What you track.** The subjects you study, your attendance marks, your timetable and calendar,
marks and grades, tasks, reminders, habits, focus sessions and syllabus progress, as you enter them
in the features you use. Attendo never marks attendance for you: every mark is your own.

**Class groups.** If you join a class group, your membership and role in it. If you are a class
rep or a teacher, what you post there: timetable changes and announcements. If you report a post
or a profile, your report.

**Friends.** Your friend requests, friends, and the people you block.

**Notifications.** If you turn on push notifications, the address your browser gives Attendo for
sending them, and the notifications themselves.

**Calendar feed.** If you subscribe to your Attendo calendar from another app, its link contains a
secret key. We store only a scrambled form of the key.

**Feedback.** If you send feedback, your message, rating and category, an email address if you
give one, and, unless you untick the box, the app version, browser and operating system.

**Technical records.** To keep Attendo safe and working: when each change you made was synced,
counts of failed sign-in attempts, and a log of security events and of what staff do in the
console. These never hold what you wrote. Like any website, our hosts also see your IP address and
browser details when you connect, and keep them in short-lived logs for security and fixing faults.

## Who can see what

- **You.** Everything you saved. Every table checks that only you can read your own rows.
- **Friends.** Your name, programme, friend code and friends. They also see your attendance
  summary per subject, unless you turn that off; this is on by default, and the first friend
  request shows the switch clearly. Your grades only if you turn that on. Turning a switch off
  stops them seeing it at once.
- **Your class groups.** Members see your display name, photo and role. Teachers see only totals
  for the whole class, from students who chose to share their attendance with teachers (off by
  default), and never when fewer than 5 students share. They never see you on your own.
- **Students at your college.** They can find you by your display name or friend code.
- **Anyone with the link to your profile photo** can open the photo.
- **Anyone who types your email address** when creating an account is told if it already has one,
  so that nobody waits for an email that isn't coming. They learn nothing else about you, and
  limits and a security check on that form slow down anyone who tries many addresses.
- **Our staff.** The few people who run Attendo can see account details such as your display name
  and email address when they handle a report or a request from you. They don't see your
  attendance, marks or other records, and each staff action is logged.

## Where your data is kept, and who helps us

We use these services to run Attendo. Each one only processes data to provide its service to us.

- **Supabase** stores your account and everything you save, in Mumbai, India. It also keeps the
  records of sign-ins for security.
- **GitHub** makes our weekly backups: one of its servers copies the database, encrypts the copy
  with a key that only we hold, and keeps it for 30 days. GitHub can't open the copy. Its servers
  are outside India.
- **Vercel** hosts the website. Its server code runs in Mumbai; the pages themselves come from the
  location in its network nearest to you.
- **Upstash**, in Mumbai, counts requests such as sign-in attempts, so that no one can try
  thousands. It stores only scrambled keys made from your IP address, email address or account ID,
  and forgets each one once its time limit passes.
- **Cloudflare Turnstile** checks that a person, not a bot, is using forms such as sign-up. It
  reads technical signals such as your IP address and browser, and isn't used to identify or track
  you.
- **Have I Been Pwned** tells us whether a new password has appeared in a known data breach. Only
  the first 5 characters of the password's scrambled hash leave our server, never the password.
- **Google** runs "Continue with Google". Its Gmail service sends Attendo's emails, such as the
  link that confirms your email address, and keeps a copy of each in Attendo's own mailbox.
- **Sentry**, in Germany, receives error reports: technical details such as the browser, the page
  and the error code, and a scrambled form of your account ID. Never your name, email address, IP
  address or what you saved.
- **Your browser's push service** (from Google, Apple, Mozilla or Microsoft) delivers push
  notifications, if you turn them on.
- **Vercel Web Analytics** is the only analytics Attendo may use. It sets no cookies and counts
  visits in total, never linked to you.

## Cookies and storage on your device

Attendo uses only the cookies it needs to sign you up and keep you signed in, so it shows no cookie
banner. There are no advertising or tracking cookies.

- `sb-…-auth-token` (sometimes split into parts ending `.0`, `.1` and so on): keeps you signed in.
  It lasts 30 days from your last visit, or until you sign out.
- `sb-…-auth-token-code-verifier`, `sb-…-auth-token-flows-code-verifier` and
  `sb-…-auth-token-flow-…-code-verifier`: set when you sign up with email, ask to reset your
  password or continue with Google, so that only the browser that started that step can finish
  it. They hold random codes and nothing about you, and they go when you sign out or 30 days after
  they were set.
- `attendo-sign-up`: set when you press "Create account", so that the link in the email can tell
  whether your account has the password you typed last. It holds a random code, which an account made
  by that press keeps too, and the time of your last try or request for that email. It goes once you
  open the link, or a day after that time.

Attendo also keeps a copy of your data in your browser's storage, so it works offline and opens
quickly. Signing out deletes it from that device. During sign-up and onboarding, the tab also
remembers the email address you used and the subjects you picked, until you close the tab.

## How long we keep it

- Your account and everything in it: until you delete your account. Deleting it in Settings takes
  effect 7 days after you ask, and until then you can cancel by signing in.
- Notifications: 60 days.
- The record of synced changes: 30 days.
- Feedback: 2 years.
- The log of security events and staff actions: 2 years.
- Backups: 30 days, so data you delete is gone from them within 30 days.

## Your rights

Under the DPDP Act you can:

- **see your data and take a copy**: what you saved shows on your own screens, and Settings will
  let you download it as files you can open in a spreadsheet;
- **correct it**: most details change in Settings, and we fix anything else you ask about;
- **delete your account** and everything in it, which also withdraws your consent;
- **name someone** to use these rights for you if you die or can't act yourself;
- **complain to us**, and if our answer doesn't settle it, to the Data Protection Board of India.

Downloading a copy and deleting your account in Settings come in a later version of Attendo. Until
then, or if you can't sign in, write to us from your account's email address and we will delete
your account for you, once we have checked that the request came from that address. We answer
every request within 90 days at the latest, the limit the DPDP Rules set.

## Children

Attendo is only for people aged 18 or older, and you confirm your age when you sign up. If we learn
that an account belongs to someone under 18, we suspend it and delete it.

## Keeping your data safe

Your data travels encrypted and is stored encrypted. Each table lets you read only your own rows,
and what others may see is checked on our server every time. Staff need two-factor sign-in to
open the console.

If a breach ever affects your data, we will tell you without delay: what happened, what it means
for you and what we are doing about it. We will also report it to the Data Protection Board of
India, as the law requires.

## Changes to this policy

The date at the top of this page is its version. When we change what we collect or how we use it,
we will tell you in Attendo before the change applies.

## Contact and grievances

For any question, request or complaint about your data, write to our grievance contact at
[attendo.app.noreply@gmail.com](mailto:attendo.app.noreply@gmail.com).
