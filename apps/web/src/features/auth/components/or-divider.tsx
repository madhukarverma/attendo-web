// "or" between the email form and the Google button: two hairlines (9.5) and the word.
export function OrDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-caption text-ink-2">
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
      {label}
      <span className="h-px flex-1 bg-line" aria-hidden="true" />
    </div>
  );
}
