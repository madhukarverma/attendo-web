# packages/core/src/notifications

Pure rules for Stage 5 notifications (spec 8.7, 6.5, 6.6). No I/O, no strings shown to users: the
minute job, server actions and service worker in `apps/web` load data, call these and do the I/O.
The plan, with every decision these files follow, is `docs/stages/stage-05-plan.md`.

| File | What's inside | Open it when |
|---|---|---|
| `plan.ts` | `planNotifications` (every kind, recipients, quiet-hour holds, dedupe key, URL, TTL) and `eventLookbackStart` | Changing when or to whom a notification goes |
| `quiet-hours.ts` | The quiet period around an instant, the hold rule (everything but reminders) | Quiet hours (NTF-F-005) |
| `prefs.ts` | `notification_prefs` write schema, tolerant reader (null = defaults, invalid = all off), kind to preference | Settings › Notifications, opt-in rules (0.4.9) |
| `messages.ts` | Message keys the job renders from `messages/en.json` (copy in the plan, "Strings") | Notification text |
| `payload.ts` | Web Push payload JSON, 80/200 character fitting, TTL and urgency | The push sender or the service worker |
| `subscriptions.ts` | Endpoint allow-list (SEC-S-013), subscription input schema, 404/410 pruning | Saving or pruning subscriptions |
| `capability.ts` | Can this browser push? NTF-601/602/603, iPhone and iPad detection | The enable flow (NTF-F-001) |
| `centre.ts` | Last 60 days grouped by local day, unread counts | The notification centre (NTF-F-006) |
| `time.ts` | Instant to local date and minutes and back, on `Intl`, cached per minute | Anything with an institution time zone |

Rules:
- Times are `HH:mm` (Postgres `HH:mm:ss` is accepted), dates `yyyy-MM-dd`, both local to the
  user's institution time zone.
- A malformed row is counted in `invalidItemCount` and skipped; any other error is thrown.
- Tests name the requirement IDs. Keep 100% coverage here (core's gate is 95%). The 2,000-user
  test guards the tick's CPU budget (plan risks): don't add per-candidate `Intl` calls.
