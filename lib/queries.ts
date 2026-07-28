import { sql } from "./db";
import type {
  Approval,
  ApprovalStatus,
  Milestone,
  MilestoneStatus,
  Project,
  ProjectStatus,
  ProjectWithDetails,
} from "./types";

export async function getProjects(): Promise<Project[]> {
  const { rows } = await sql<Project>`
    SELECT * FROM projects ORDER BY created_at DESC
  `;
  return rows;
}

export async function getDashboardData(): Promise<{
  projects: Project[];
  milestones: Milestone[];
  approvals: Approval[];
}> {
  const [{ rows: projects }, { rows: milestones }, { rows: approvals }] =
    await Promise.all([
      sql<Project>`SELECT * FROM projects ORDER BY created_at DESC`,
      sql<Milestone>`SELECT * FROM milestones ORDER BY start_date ASC`,
      sql<Approval>`SELECT * FROM approvals ORDER BY due_date ASC NULLS LAST`,
    ]);
  return { projects, milestones, approvals };
}

export async function getProjectWithDetails(
  id: number
): Promise<ProjectWithDetails | null> {
  const [{ rows: projectRows }, { rows: milestoneRows }, { rows: approvalRows }] =
    await Promise.all([
      sql<Project>`SELECT * FROM projects WHERE id = ${id}`,
      sql<Milestone>`
        SELECT * FROM milestones
        WHERE project_id = ${id}
        ORDER BY start_date ASC, sort_order ASC
      `,
      sql<Approval>`
        SELECT * FROM approvals
        WHERE project_id = ${id}
        ORDER BY due_date ASC NULLS LAST, sort_order ASC
      `,
    ]);

  const project = projectRows[0];
  if (!project) return null;

  return { ...project, milestones: milestoneRows, approvals: approvalRows };
}

export async function createProject(data: {
  name: string;
  location: string;
  status: ProjectStatus;
  description: string;
  start_date: string | null;
  target_completion_date: string | null;
}): Promise<Project> {
  const { rows } = await sql<Project>`
    INSERT INTO projects (name, location, status, description, start_date, target_completion_date)
    VALUES (${data.name}, ${data.location}, ${data.status}, ${data.description}, ${data.start_date}, ${data.target_completion_date})
    RETURNING *
  `;
  return rows[0];
}

export async function updateProjectStatus(
  id: number,
  status: ProjectStatus
): Promise<void> {
  await sql`
    UPDATE projects SET status = ${status}, updated_at = now() WHERE id = ${id}
  `;
}

export async function deleteProject(id: number): Promise<void> {
  await sql`DELETE FROM projects WHERE id = ${id}`;
}

export async function createMilestone(
  projectId: number,
  data: { title: string; phase: string; start_date: string; end_date: string }
): Promise<Milestone> {
  const { rows } = await sql<Milestone>`
    INSERT INTO milestones (project_id, title, phase, start_date, end_date)
    VALUES (${projectId}, ${data.title}, ${data.phase}, ${data.start_date}, ${data.end_date})
    RETURNING *
  `;
  return rows[0];
}

export async function updateMilestoneStatus(
  id: number,
  status: MilestoneStatus
): Promise<void> {
  await sql`
    UPDATE milestones SET status = ${status}, updated_at = now() WHERE id = ${id}
  `;
}

export async function deleteMilestone(id: number): Promise<void> {
  await sql`DELETE FROM milestones WHERE id = ${id}`;
}

export async function createApproval(
  projectId: number,
  data: { name: string; authority: string; due_date: string | null; notes: string }
): Promise<Approval> {
  const { rows } = await sql<Approval>`
    INSERT INTO approvals (project_id, name, authority, due_date, notes)
    VALUES (${projectId}, ${data.name}, ${data.authority}, ${data.due_date}, ${data.notes})
    RETURNING *
  `;
  return rows[0];
}

export async function updateApprovalStatus(
  id: number,
  status: ApprovalStatus
): Promise<void> {
  if (status === "submitted") {
    await sql`
      UPDATE approvals
      SET status = ${status}, updated_at = now(),
          submitted_date = COALESCE(submitted_date, CURRENT_DATE)
      WHERE id = ${id}
    `;
  } else if (status === "approved" || status === "rejected") {
    await sql`
      UPDATE approvals
      SET status = ${status}, updated_at = now(),
          decision_date = COALESCE(decision_date, CURRENT_DATE)
      WHERE id = ${id}
    `;
  } else {
    await sql`
      UPDATE approvals SET status = ${status}, updated_at = now() WHERE id = ${id}
    `;
  }
}

export async function deleteApproval(id: number): Promise<void> {
  await sql`DELETE FROM approvals WHERE id = ${id}`;
}
