export function ProgressBar({
  percent,
  over = false,
  size = "md",
}: {
  percent: number;
  over?: boolean;
  size?: "md" | "lg";
}) {
  const safePercent = Number.isFinite(percent) ? Math.max(percent, 0) : 0;
  const width = Math.min(safePercent, 100);
  const tone = over ? "is-over" : safePercent >= 85 ? "is-warning" : "";

  return (
    <div
      className={`progress-track progress-${size} ${tone}`}
      role="progressbar"
      aria-label="Budget used"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
      aria-valuetext={`${Math.round(safePercent)}% of budget used`}
    >
      <span style={{ width: `${width}%` }} />
    </div>
  );
}
