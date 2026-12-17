// Spec 0.6 and 4.7: a date with a year reads `d MMM yyyy` ("4 Jan 2027"), in `en-IN` and India
// Standard Time, the institution's time zone. One formatter for every screen that shows one.
const DATE = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

export function formatDate(date: Date): string {
  return DATE.format(date);
}
