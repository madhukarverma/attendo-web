// Feedback (FDB, spec 8.14) and the console's Feedback section (CON-F-003).
export {
  FEEDBACK_STATUSES,
  feedbackAccess,
  type FeedbackAccess,
  type FeedbackStatus,
  type PlatformRole,
} from './console';
export { describeDevice } from './device';
export {
  FEEDBACK_CATEGORIES,
  FEEDBACK_ERRORS,
  FEEDBACK_LIMITS,
  deviceSummary,
  feedbackInputSchema,
  feedbackReference,
  parseErrorCodeParam,
  toFeedbackRow,
  type DeviceDetails,
  type FeedbackCategory,
  type FeedbackFormValues,
  type FeedbackInput,
  type FeedbackRow,
} from './form';
