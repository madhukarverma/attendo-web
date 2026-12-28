// Spinner: something is on its way. It stands in the place of an icon, 20 px: a Button's while it's
// loading (9.6), and a link's while the page it leads to comes (the app's link-status.tsx).

export function Spinner() {
  return <span className="ui-spinner" aria-hidden="true" />;
}
