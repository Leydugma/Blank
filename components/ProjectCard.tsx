import Link from "next/link";
import { MapPin, Wrench } from "lucide-react";
import type { Project } from "@/lib/types";
import StatusChip from "./StatusChip";
import { formatDate, isOverdue, daysUntil } from "@/lib/dates";

const STATUS_COLOR: Record<string, string> = {
  Planning: "var(--ochre)",
  "In Progress": "var(--sage)",
  "On Hold": "var(--rust)",
  Complete: "var(--structural)",
};

export default function ProjectCard({ project }: { project: Project }) {
  const overdue = isOverdue(project.next_follow_up);
  const dLeft = daysUntil(project.next_follow_up);

  return (
    <Link href={`/projects/${project.id}`} className="project-card">
      <div
        className="project-card-bar"
        style={{ background: STATUS_COLOR[project.status] ?? "var(--ink-soft)" }}
      />
      <div className="project-card-body">
        <div style={{ minWidth: 0 }}>
          <div className="project-card-name-row">
            <span className="fx project-card-name">{project.name}</span>
            <StatusChip status={project.status} />
          </div>
          {project.address && (
            <div className="project-card-line">
              <MapPin size={12} /> {project.address}
            </div>
          )}
          {project.vendor && (
            <div className="project-card-line">
              <Wrench size={12} /> With {project.vendor}
            </div>
          )}
        </div>
        {project.next_follow_up && (
          <div className={`followup-box ${overdue ? "overdue" : ""}`}>
            <div className="followup-label">Follow up</div>
            <div className="followup-date mono">{formatDate(project.next_follow_up)}</div>
            {overdue ? (
              <div className="followup-sub">overdue</div>
            ) : dLeft !== null ? (
              <div className="followup-sub">{dLeft === 0 ? "today" : `in ${dLeft}d`}</div>
            ) : null}
          </div>
        )}
      </div>
    </Link>
  );
}
