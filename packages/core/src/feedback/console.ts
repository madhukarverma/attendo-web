// CON-F-003 and section 7: who may read feedback in the console, see its contact field and change
// its status. The console RPCs (Stage 8 TG7) apply the same rules in SQL.

export type PlatformRole = 'super_admin' | 'admin' | 'moderator' | 'maintainer' | 'developer';

export const FEEDBACK_STATUSES = ['new', 'triaged', 'closed'] as const;

export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

/** Section 7, "Read feedback": moderators, developers (without the contact field), admins. */
const READERS: readonly PlatformRole[] = ['moderator', 'developer', 'admin', 'super_admin'];

/** Readers other than developers. They also triage (Stage 8 plan, decision D6). */
const FULL_ACCESS: readonly PlatformRole[] = ['moderator', 'admin', 'super_admin'];

export interface FeedbackAccess {
  read: boolean;
  seeContact: boolean;
  changeStatus: boolean;
}

/** A person can hold several roles; the widest one counts. */
export function feedbackAccess(roles: readonly PlatformRole[]): FeedbackAccess {
  const full = roles.some((role) => FULL_ACCESS.includes(role));
  return {
    read: roles.some((role) => READERS.includes(role)),
    seeContact: full,
    changeStatus: full,
  };
}
