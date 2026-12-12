// One email pattern for the auth forms (spec 4.6): the schemas check addresses with it, and the
// email fields check it as the student types, so the browser stops a typo such as "name@gmail"
// with its own message before the form runs its schema. It is Zod 4's default pattern, copied
// here because importing Zod would put its core in the sign-in pages (PERF-N-003).
export const EMAIL_PATTERN =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;
