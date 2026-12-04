/** Remaining time as a shrinking line (countdowns are never shown as numbers). */
export default function TimeLine({ fraction, className }: { fraction: number; className?: string }) {
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <div className={`timeline ${className ?? ''}`} aria-hidden="true">
      <div className="timeline-bar" style={{ transform: `scaleX(${f})` }} />
    </div>
  );
}
