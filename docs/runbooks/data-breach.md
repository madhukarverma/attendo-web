# Runbook: personal data breach

Spec 12 (PRV-P-008), 16.3 (always SEV1), Stage 0 TG18. Run it alongside `incident.md`.

India's Digital Personal Data Protection Act, 2023 (DPDP) applies to Attendo. A **personal data
breach** is any unauthorised processing, or any accidental disclosure, acquisition, sharing, use,
change or destruction of personal data, or loss of access to it, that harms its confidentiality,
integrity or availability (section 2(u)). So a lost table counts as much as a leaked one.

What the law asks (Rule 7 of the DPDP Rules, 2025, notified in November 2025; checked 12 December
2026): tell each affected person and the Data Protection Board **without delay**, then send the
Board a full report **within 72 hours** of becoming aware. Rule 7 comes into force 18 months after
notification (May 2027); Attendo follows it from the start. Read the current text of the Act and
the Rules before sending anything (the government's summary:
<https://pib.gov.in/PressReleasePage.aspx?PRID=2190655>).

## Where the record lives

The breach record (timeline, affected accounts, evidence, copies of the notices) holds real user
data, so it never goes into git: not `attendo-web` (public), not `attendo-backups` (history would
outlive the retention and erasure rules), not an issue, Sentry, or a chat with Claude. Keep it
offline only: a folder on the USB drive with the backup key, encrypted with `age` to the Owner's
key (`age -r <public key> -o record.tar.age record.tar`), and delete it once the Board's case is
closed and PRV-P-007 allows. When you ask Claude for help, describe the fault, not the people
(rule 10 in `CLAUDE.md`).

## 1. Contain (first hour)

- Stop the leak with `incident.md` step 3: roll back, turn the feature's flag off, stop the job.
- If a key or password may be out, rotate it now (`rotate-secrets.md`). A leaked service-role key
  or database password is the worst case: rotate it before anything else.
- Suspend accounts that are abusing access (console, Stage 4), and block their IPs in Vercel ›
  Firewall if needed.
- Keep evidence; don't delete rows or logs. Copy what you need straight away: Vercel's runtime logs
  are kept for only 1 hour on Hobby, and Supabase's for a short time on Free. Export the relevant
  `audit_log` rows (6.5) into the offline record.

## 2. Assess (same day)

Write down, in the offline record:

- what happened and how it was found, with times in IST;
- which data (tables and columns: names, emails, attendance, marks, messages), and whether it was
  read, changed, deleted or made unavailable;
- whose data: the number of accounts, and the list (user IDs) for the notices;
- since when, and whether it is still possible;
- the likely consequences for a student (for example "classmates could see your attendance");
- where it happened (which service, region `ap-south-1` or `bom1`, or a third party such as Sentry
  or Upstash).

## 3. Tell the Board without delay

Send the Data Protection Board of India a first intimation as soon as you know a breach happened,
even if the details are incomplete. The Board works online: use its current portal (find it from
MeitY's or the Board's official site, never from a link in an email). It covers: what happened (nature, extent, timing and location) and its likely impact.

## 4. Tell each affected student without delay

By email to the address on the account, and in the app once notifications exist (Stage 5). One
message per person, in plain words, with:

1. what happened, how much of their data, and when;
2. what it means for them;
3. what Attendo has done and is doing about it;
4. what they can do to stay safe (for example change their password, sign out other devices in
   Settings, watch for phishing emails pretending to be Attendo);
5. who to contact with questions: the grievance address shown on `/privacy` (PRV-P-004).

No blame, no jargon, no stack traces (rule 7). Keep a copy of each notice in the offline record.

## 5. Full report to the Board (within 72 hours)

Unless the Board grants more time on a written request, send within 72 hours of becoming aware:

- the updated, detailed description;
- the broad facts: the events, circumstances and reasons that led to the breach;
- what was done to limit it;
- what is known about who caused it, if anyone;
- what changes stop it happening again;
- a report on the notices sent to students (how many, when, how).

## 6. Record and learn

- Finish the offline record: timeline, decisions, notices, the Board's reference number.
- Write the public postmortem (`incident.md` step 6) without personal data.
- Add the threat to `docs/security/threat-model.md` with its mitigation and the test that proves
  it, and a review-log line.
- Other reporting: CERT-In's 2022 directions ask service providers and companies to report certain
  cyber incidents to CERT-In (<https://www.cert-in.org.in>) within 6 hours. Attendo is run by one
  person, not a company, so this may not apply; when unsure, report, because it costs nothing.
