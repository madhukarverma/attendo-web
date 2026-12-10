// Notification rules for Stage 5 (spec 8.7). See CLAUDE.md in this folder.
export { groupForCentre, unreadIds, CENTRE_DAYS, type CentreDay, type CentreItem } from './centre';
export {
  isAppleMobile,
  pushCapability,
  type BrowserPushFacts,
  type PushCapability,
} from './capability';
export {
  NOTIFICATION_MESSAGE_KEYS,
  type MessageRef,
  type NotificationMessageKey,
  type RelativeDay,
} from './messages';
export {
  buildPushPayload,
  fitText,
  isSameOriginPath,
  pushOptions,
  BODY_MAX,
  MAX_PAYLOAD_BYTES,
  TITLE_MAX,
  type PushPayload,
  type RenderedNotification,
} from './payload';
export {
  dedupeKey,
  eventLookbackStart,
  planNotifications,
  DEFAULT_WINDOW_MINUTES,
  type AnnouncementEvent,
  type ChangeKind,
  type ClassOccurrence,
  type FriendRequestEvent,
  type GroupChangeEvent,
  type GroupMoveEvent,
  type NotificationAction,
  type NotificationDraft,
  type NotificationRefType,
  type PlanInput,
  type PlanResult,
  type ReminderCandidate,
  type UserContext,
} from './plan';
export {
  isKindEnabled,
  notificationPrefsSchema,
  readNotificationPrefs,
  DEFAULT_NOTIFICATION_PREFS,
  MINUTES_BEFORE_OPTIONS,
  NOTIFICATION_KINDS,
  NOTIFICATIONS_OFF,
  type NotificationKind,
  type NotificationPrefs,
  type QuietHours,
} from './prefs';
export { deliveryTime, isHeldByQuietHours, quietPeriodAt, type QuietPeriod } from './quiet-hours';
export {
  applyPushResult,
  clampUserAgent,
  isAllowedPushEndpoint,
  pushSubscriptionInputSchema,
  PRUNE_AFTER_GONE,
  PUSH_SERVICE_HOSTS,
  type PushSendResult,
  type PushSubscriptionInput,
  type SubscriptionHealth,
} from './subscriptions';
export { addDays, fromLocal, toLocal, type LocalDate, type LocalTime } from './time';
