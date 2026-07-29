import { AlertTriangle } from "lucide-react";
import TopBar from "@/components/TopBar";
import ProjectCard from "@/components/ProjectCard";
import ReminderBanner from "@/components/ReminderBanner";
import { getProjects, getSetting, getReminderSentToday } from "@/lib/queries";
import { isDbConfigured } from "@/lib/db";
import { formatDate, isOverdue, todayISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  if (!isDbConfigured()) {
    return (
      <>
        <TopBar />
        <div className="shell">
          <SetupNotice />
        </div>
      </>
    );
  }

  let projects, notifyEmail, alreadySent;
  try {
    [projects, notifyEmail, alreadySent] = await Promise.all([
      getProjects(),
      getSetting("notify_email"),
      getReminderSentToday(),
    ]);
  } catch {
    return (
      <>
        <TopBar />
        <div className="shell">
          <SetupNotice />
        </div>
      </>
    );
  }

  const today = todayISO();
  const withFollowUp = projects.filter((p) => p.next_follow_up);
  const overdue = withFollowUp
    .filter((p) => isOverdue(p.next_follow_up))
    .sort((a, b) => (a.next_follow_up as string).localeCompare(b.next_follow_up as string));
  const dueToday = withFollowUp.filter((p) => p.next_follow_up === today);

  return (
    <>
      <TopBar />
      <div className="shell">
        <div className="page-head">
          <div>
            <div className="fx page-title">Projects</div>
            <div className="page-sub">
              {projects.length} project{projects.length === 1 ? "" : "s"} on file
            </div>
          </div>
        </div>

        {dueToday.length > 0 && (
          <ReminderBanner
            dueToday={dueToday}
            notifyEmail={notifyEmail || ""}
            alreadySent={alreadySent}
          />
        )}

        {overdue.length > 0 && (
          <div className="banner banner-rust">
            <div className="banner-head">
              <AlertTriangle size={15} /> {overdue.length} follow-up{overdue.length > 1 ? "s" : ""} overdue
            </div>
            {overdue.map((p) => (
              <a key={p.id} href={`/projects/${p.id}`} className="banner-row">
                <b>{p.name}</b> — was due {formatDate(p.next_follow_up)}
              </a>
            ))}
          </div>
        )}

        {projects.length === 0 ? (
          <div className="empty-state">
            <div className="fx">No projects yet</div>
            <div style={{ fontSize: 13.5 }}>Use &ldquo;New project&rdquo; to add your first one.</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function SetupNotice() {
  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <h2 className="fx" style={{ marginBottom: 10, fontSize: 18 }}>
        Database not connected
      </h2>
      <p className="muted">
        This project isn&rsquo;t wired up to a Postgres database yet. In the Vercel
        dashboard, open this project, add the <strong>Postgres</strong> storage
        integration, then run the migration described in <code>README.md</code> to
        create the tables. Once <code>POSTGRES_URL</code> is set, reload this page.
      </p>
    </div>
  );
}
