import type { Milestone } from "@/lib/types";
import { formatDate, todayISO } from "@/lib/dates";

function daysBetween(a: string, b: string): number {
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / msPerDay);
}

export default function GanttChart({ milestones }: { milestones: Milestone[] }) {
  if (milestones.length === 0) {
    return <p className="gantt-empty">No milestones yet — add one below to start the timeline.</p>;
  }

  const starts = milestones.map((m) => m.start_date);
  const ends = milestones.map((m) => m.end_date);
  const rangeStart = starts.reduce((a, b) => (a < b ? a : b));
  const rangeEndRaw = ends.reduce((a, b) => (a > b ? a : b));
  // pad range by ~4% on each side so bars aren't flush with the edges
  const totalSpan = Math.max(daysBetween(rangeStart, rangeEndRaw), 1);
  const pad = Math.max(Math.round(totalSpan * 0.04), 1);
  const rangeStartDate = new Date(rangeStart);
  rangeStartDate.setDate(rangeStartDate.getDate() - pad);
  const rangeEndDate = new Date(rangeEndRaw);
  rangeEndDate.setDate(rangeEndDate.getDate() + pad);
  const rangeStartISO = rangeStartDate.toISOString().slice(0, 10);
  const span = Math.max(daysBetween(rangeStartISO, rangeEndDate.toISOString().slice(0, 10)), 1);

  const monthMarkers: { label: string; leftPct: number }[] = [];
  const cursor = new Date(rangeStartDate);
  cursor.setDate(1);
  while (cursor <= rangeEndDate) {
    const iso = cursor.toISOString().slice(0, 10);
    monthMarkers.push({
      label: cursor.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
      leftPct: (daysBetween(rangeStartISO, iso) / span) * 100,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  const today = todayISO();
  const showToday = today >= rangeStartISO && today <= rangeEndDate.toISOString().slice(0, 10);
  const todayLeftPct = (daysBetween(rangeStartISO, today) / span) * 100;

  return (
    <div className="gantt">
      <div className="gantt-axis">
        {monthMarkers.map((m, i) => (
          <span key={i}>{m.label}</span>
        ))}
      </div>
      <div className="gantt-rows">
        {milestones.map((m) => {
          const leftPct = (daysBetween(rangeStartISO, m.start_date) / span) * 100;
          const widthPct = Math.max(
            (daysBetween(m.start_date, m.end_date) / span) * 100,
            0.8
          );
          return (
            <div className="gantt-row" key={m.id}>
              <div className="gantt-row-label">
                {m.title}
                <span className="muted mono">
                  {formatDate(m.start_date)} – {formatDate(m.end_date)}
                </span>
              </div>
              <div className="gantt-track">
                {showToday && (
                  <div className="gantt-today" style={{ left: `${todayLeftPct}%` }} />
                )}
                <div
                  className={`gantt-bar status-${m.status}`}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  title={`${m.title}: ${formatDate(m.start_date)} – ${formatDate(m.end_date)}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
