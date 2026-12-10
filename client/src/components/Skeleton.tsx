export function PageSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="page" role="status" aria-live="polite" aria-label="Loading content">
      <div className="skeleton skeleton-kicker" />
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-text" />
      <div className="grid grid-2" style={{ marginTop: 24 }}>
        {Array.from({ length: rows }).map((_, i) => (
          <div className="card" key={i}>
            <div className="skeleton skeleton-kicker" />
            <div className="skeleton skeleton-text" />
            <div className="skeleton skeleton-text" style={{ width: "70%" }} />
          </div>
        ))}
      </div>
    </div>
  );
}
