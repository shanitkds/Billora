export default function Loading() {
  return (
    <div className="flex flex-1 items-center justify-center p-8" role="status" aria-live="polite">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-border border-t-primary" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
