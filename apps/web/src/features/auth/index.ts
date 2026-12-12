// The auth feature (spec 8.1): its only public entry (4.5). TG8 adds the screens.
export {
  forgotPasswordAction,
  recordConsentAction,
  resendVerificationAction,
  resetPasswordAction,
  signInAction,
  signOutAction,
  signOutEverywhereAction,
  signUpAction,
} from './server/actions';
export { callbackTarget, GOOGLE_FLOW } from './server/callback';
export type { AuthErrorCode, AuthField, AuthResult } from './server/result';
export {
  consentSchema,
  forgotPasswordSchema,
  passwordSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from './schemas';
export type {
  ConsentInput,
  ForgotPasswordInput,
  ResendVerificationInput,
  ResetPasswordInput,
  SignInInput,
  SignUpInput,
} from './schemas';
