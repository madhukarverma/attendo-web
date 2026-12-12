// The auth feature (spec 8.1): its only public entry (4.5).
export { ForgotPasswordScreen } from './components/forgot-password-screen';
export { ResetPasswordScreen } from './components/reset-password-screen';
export { SignInScreen } from './components/sign-in-screen';
export { SignUpScreen } from './components/sign-up-screen';
export { VerifyEmailScreen } from './components/verify-email-screen';
export { WelcomeScreen } from './components/welcome-screen';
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
