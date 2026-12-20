/**
 * Shown the moment a menu item is clicked, while the next page loads, so the
 * admin always answers straight away. It also lets the menu links load ahead
 * of time. Same shapes as a normal page: header, a few cards, a table.
 */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse">
      <div className="mb-8 space-y-3">
        <div className="h-8 w-56 rounded-lg bg-line/70" />
        <div className="h-4 w-80 max-w-full rounded bg-line/50" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl border border-line bg-card" />
        ))}
      </div>
      <div className="mt-6 space-y-3 rounded-2xl border border-line bg-card p-5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-4 rounded bg-line/50" style={{ width: `${90 - i * 8}%` }} />
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
