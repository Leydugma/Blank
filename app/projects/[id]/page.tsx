import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import StatusChip from "@/components/StatusChip";
import StatusSelectForm from "@/components/StatusSelectForm";
import GanttChart from "@/components/GanttChart";
import MilestoneList from "@/components/MilestoneList";
import ApprovalsTable from "@/components/ApprovalsTable";
import { getProjectWithDetails } from "@/lib/queries";
import { PROJECT_STATUSES } from "@/lib/types";
import { formatDate } from "@/lib/dates";
import { deleteProjectAction, updateProjectStatusAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isFinite(id)) notFound();

  const project = await getProjectWithDetails(id);
  if (!project) notFound();

  return (
    <>
      <SiteHeader />
      <div className="shell">
        <div className="detail-header">
          <div>
            <h1>{project.name}</h1>
            <div className="detail-sub">
              {project.location && <span>{project.location}</span>}
              {project.start_date && (
                <span className="mono">
                  {formatDate(project.start_date)} → {formatDate(project.target_completion_date)}
                </span>
              )}
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <StatusSelectForm
              action={updateProjectStatusAction}
              hidden={{ project_id: project.id }}
              options={PROJECT_STATUSES}
              current={project.status}
            />
            <form action={deleteProjectAction} className="inline-form">
              <input type="hidden" name="project_id" value={project.id} />
              <button className="btn btn-ghost btn-small" type="submit">
                Delete Project
              </button>
            </form>
          </div>
        </div>

        {project.description && (
          <p className="muted" style={{ marginBottom: 28, maxWidth: 720 }}>
            {project.description}
          </p>
        )}

        <div className="detail-grid">
          <div className="panel">
            <div className="panel-head">
              <h2>Timeline</h2>
              <StatusChip status={project.status} />
            </div>
            <GanttChart milestones={project.milestones} />
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2>Milestones</h2>
            </div>
            <MilestoneList projectId={project.id} milestones={project.milestones} />
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2>Approvals Register</h2>
            </div>
            <ApprovalsTable projectId={project.id} approvals={project.approvals} />
          </div>
        </div>
      </div>
    </>
  );
}
