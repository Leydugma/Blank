import Link from "next/link";
import type { Approval, Milestone, Project } from "@/lib/types";
import StatusChip from "./StatusChip";
import { formatDate } from "@/lib/dates";

export default function ProjectCard({
  project,
  milestones,
  approvals,
}: {
  project: Project;
  milestones: Milestone[];
  approvals: Approval[];
}) {
  const today = new Date().toISOString().slice(0, 10);
  const nextMilestone = milestones
    .filter((m) => m.status !== "complete")
    .sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  const openApprovals = approvals.filter(
    (a) => a.status !== "approved" && a.status !== "rejected"
  );
  const overdue = openApprovals.filter((a) => a.due_date && a.due_date < today);

  return (
    <Link href={`/projects/${project.id}`} className="project-card">
      <div className="project-card-name">{project.name}</div>
      {project.location && (
        <div className="project-card-location">{project.location}</div>
      )}
      <StatusChip status={project.status} />
      <div className="project-card-meta">
        <span>
          {nextMilestone
            ? `Next: ${nextMilestone.title} · ${formatDate(nextMilestone.start_date)}`
            : "No upcoming milestones"}
        </span>
      </div>
      <div className="project-card-meta">
        <span>
          {openApprovals.length} approval{openApprovals.length === 1 ? "" : "s"} open
        </span>
        {overdue.length > 0 && (
          <span className="flag">{overdue.length} overdue</span>
        )}
      </div>
    </Link>
  );
}
