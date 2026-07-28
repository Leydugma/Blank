import SiteHeader from "@/components/SiteHeader";
import ProjectCard from "@/components/ProjectCard";
import { getDashboardData } from "@/lib/queries";
import { isDbConfigured } from "@/lib/db";
import { PROJECT_STATUSES } from "@/lib/types";
import { todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  if (!isDbConfigured()) {
    return (
      <>
        <SiteHeader />
        <div className="shell">
          <SetupNotice />
        </div>
      </>
    );
  }

  let data;
  try {
    data = await getDashboardData();
  } catch {
    return (
      <>
        <SiteHeader />
        <div className="shell">
          <SetupNotice />
        </div>
      </>
    );
  }

  const { projects, milestones, approvals } = data;
  const today = todayISO();

  const openApprovals = approvals.filter(
    (a) => a.status !== "approved" && a.status !== "rejected"
  );
  const overdueApprovals = openApprovals.filter((a) => a.due_date && a.due_date < today);
  const activeProjects = projects.filter((p) => p.status !== "complete");
  const in14 = new Date();
  in14.setDate(in14.getDate() + 14);
  const upcomingMilestones = milestones.filter(
    (m) => m.status !== "complete" && m.start_date >= today && m.start_date <= in14.toISOString().slice(0, 10)
  );

  return (
    <>
      <SiteHeader />
      <div className="shell">
        <div className="summary-strip">
          <div className="summary-cell">
            <div className="summary-value">{activeProjects.length}</div>
            <div className="summary-label">Active Projects</div>
          </div>
          <div className="summary-cell">
            <div className="summary-value">{openApprovals.length}</div>
            <div className="summary-label">Approvals Open</div>
          </div>
          <div className="summary-cell">
            <div className={`summary-value ${overdueApprovals.length ? "warn" : ""}`}>
              {overdueApprovals.length}
            </div>
            <div className="summary-label">Approvals Overdue</div>
          </div>
          <div className="summary-cell">
            <div className="summary-value">{upcomingMilestones.length}</div>
            <div className="summary-label">Milestones Next 14 Days</div>
          </div>
        </div>

        {projects.length === 0 ? (
          <div className="empty-state">
            No projects yet. Use "+ New Project" to register your first development.
          </div>
        ) : (
          <div className="kanban">
            {PROJECT_STATUSES.map((column) => {
              const columnProjects = projects.filter((p) => p.status === column.value);
              return (
                <div key={column.value}>
                  <div className="kanban-column-head">
                    <span className="kanban-column-title">{column.label}</span>
                    <span className="kanban-column-count">{columnProjects.length}</span>
                  </div>
                  <div className="kanban-cards">
                    {columnProjects.length === 0 ? (
                      <div className="kanban-empty">Empty</div>
                    ) : (
                      columnProjects.map((project) => (
                        <ProjectCard
                          key={project.id}
                          project={project}
                          milestones={milestones.filter((m) => m.project_id === project.id)}
                          approvals={approvals.filter((a) => a.project_id === project.id)}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

function SetupNotice() {
  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <h2 style={{ marginBottom: 10 }}>Database not connected</h2>
      <p className="muted">
        This project isn&rsquo;t wired up to a Postgres database yet. In the Vercel
        dashboard, open this project, add the <strong>Postgres</strong> storage
        integration, then run the migration described in <code>README.md</code> to
        create the tables. Once <code>POSTGRES_URL</code> is set, reload this page.
      </p>
    </div>
  );
}
