const LABELS: Record<string, string> = {
  not_started: "Not Started",
  planning: "Planning",
  in_progress: "In Progress",
  approvals: "Approvals",
  submitted: "Submitted",
  under_review: "Under Review",
  construction: "Construction",
  complete: "Complete",
  approved: "Approved",
  delayed: "Delayed",
  rejected: "Rejected",
  on_hold: "On Hold",
};

export default function StatusChip({ status }: { status: string }) {
  return <span className={`chip chip-${status}`}>{LABELS[status] ?? status}</span>;
}
