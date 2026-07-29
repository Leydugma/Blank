import { sql } from "./db";
import type {
  CalendarEvent,
  EventType,
  Project,
  ProjectStatus,
  ProjectUpdate,
  Vendor,
} from "./types";

// Date columns are cast to text explicitly in every query below: the
// underlying driver parses Postgres DATE columns into JS Date objects by
// default, but the rest of this app treats dates as plain ISO strings
// (sorting, string comparisons, formatDate). The column list is spelled out
// in full in each query rather than interpolated as a shared constant,
// because the `sql` tagged template binds every ${} interpolation as a
// query parameter rather than splicing in raw SQL.

export async function getProjects(): Promise<Project[]> {
  const { rows } = await sql<Project>`
    SELECT id, name, address, status, vendor, next_step, timeline,
           next_follow_up::text, ai_summary, ai_summary_at::text,
           lat, lng, pin_color, pin_shape, created_at, updated_at
    FROM projects ORDER BY created_at DESC
  `;
  return rows;
}

export async function getProject(id: number): Promise<Project | null> {
  const { rows } = await sql<Project>`
    SELECT id, name, address, status, vendor, next_step, timeline,
           next_follow_up::text, ai_summary, ai_summary_at::text,
           lat, lng, pin_color, pin_shape, created_at, updated_at
    FROM projects WHERE id = ${id}
  `;
  return rows[0] ?? null;
}

export async function getUpdates(projectId: number): Promise<ProjectUpdate[]> {
  const { rows } = await sql<ProjectUpdate>`
    SELECT id, project_id, text, next_step, timeline,
           follow_up::text, vendor, author, date::text
    FROM updates
    WHERE project_id = ${projectId}
    ORDER BY date DESC, id DESC
  `;
  return rows;
}

export async function createProject(data: {
  name: string;
  address: string;
  status: ProjectStatus;
}): Promise<Project> {
  const { rows } = await sql<Project>`
    INSERT INTO projects (name, address, status)
    VALUES (${data.name}, ${data.address}, ${data.status})
    RETURNING id, name, address, status, vendor, next_step, timeline,
              next_follow_up::text, ai_summary, ai_summary_at::text,
              lat, lng, pin_color, pin_shape, created_at, updated_at
  `;
  return rows[0];
}

export async function updateProjectStatus(
  id: number,
  status: ProjectStatus
): Promise<void> {
  await sql`UPDATE projects SET status = ${status}, updated_at = now() WHERE id = ${id}`;
}

export async function updateProjectInfo(
  id: number,
  data: { name: string; address: string; clearCoords: boolean }
): Promise<void> {
  if (data.clearCoords) {
    await sql`
      UPDATE projects
      SET name = ${data.name}, address = ${data.address}, lat = NULL, lng = NULL, updated_at = now()
      WHERE id = ${id}
    `;
  } else {
    await sql`
      UPDATE projects
      SET name = ${data.name}, address = ${data.address}, updated_at = now()
      WHERE id = ${id}
    `;
  }
}

export async function updateProjectCoords(
  id: number,
  lat: number,
  lng: number
): Promise<void> {
  await sql`UPDATE projects SET lat = ${lat}, lng = ${lng}, updated_at = now() WHERE id = ${id}`;
}

export async function updateProjectPinStyle(
  id: number,
  pinColor: string | null,
  pinShape: string | null
): Promise<void> {
  await sql`
    UPDATE projects SET pin_color = ${pinColor}, pin_shape = ${pinShape}, updated_at = now()
    WHERE id = ${id}
  `;
}

export async function deleteProject(id: number): Promise<void> {
  await sql`DELETE FROM projects WHERE id = ${id}`;
}

export async function createUpdate(
  projectId: number,
  data: {
    text: string;
    nextStep: string;
    timeline: string;
    followUp: string | null;
    vendor: string;
    author: string;
  }
): Promise<void> {
  await sql`
    INSERT INTO updates (project_id, text, next_step, timeline, follow_up, vendor, author)
    VALUES (${projectId}, ${data.text}, ${data.nextStep}, ${data.timeline}, ${data.followUp}, ${data.vendor}, ${data.author})
  `;

  // Mirror the update's forward-looking fields onto the project record so
  // the dashboard/vendor/calendar views can read current state without
  // joining the full update log every time.
  if (data.vendor) {
    await sql`UPDATE projects SET vendor = ${data.vendor}, updated_at = now() WHERE id = ${projectId}`;
  }
  if (data.nextStep) {
    await sql`UPDATE projects SET next_step = ${data.nextStep}, updated_at = now() WHERE id = ${projectId}`;
  }
  if (data.timeline) {
    await sql`UPDATE projects SET timeline = ${data.timeline}, updated_at = now() WHERE id = ${projectId}`;
  }
  await sql`UPDATE projects SET next_follow_up = ${data.followUp}, updated_at = now() WHERE id = ${projectId}`;
}

export async function saveAiSummary(id: number, summary: string): Promise<void> {
  await sql`
    UPDATE projects
    SET ai_summary = ${summary}, ai_summary_at = CURRENT_DATE, updated_at = now()
    WHERE id = ${id}
  `;
}

export async function getVendors(): Promise<Vendor[]> {
  const { rows } = await sql<Vendor>`
    SELECT id, name, phone, email, notes FROM vendors ORDER BY name ASC
  `;
  return rows;
}

export async function upsertVendor(data: {
  name: string;
  phone: string;
  email: string;
  notes: string;
}): Promise<void> {
  await sql`
    INSERT INTO vendors (name, phone, email, notes)
    VALUES (${data.name}, ${data.phone}, ${data.email}, ${data.notes})
    ON CONFLICT (name) DO UPDATE SET phone = ${data.phone}, email = ${data.email}, notes = ${data.notes}
  `;
}

export async function getCalendarEvents(): Promise<CalendarEvent[]> {
  const { rows } = await sql<CalendarEvent>`
    SELECT id, title, date::text, time, type, project_id, notes
    FROM calendar_events ORDER BY date ASC, time ASC NULLS LAST
  `;
  return rows;
}

export async function createCalendarEvent(data: {
  title: string;
  date: string;
  time: string;
  type: EventType;
  projectId: number | null;
  notes: string;
}): Promise<void> {
  await sql`
    INSERT INTO calendar_events (title, date, time, type, project_id, notes)
    VALUES (${data.title}, ${data.date}, ${data.time || null}, ${data.type}, ${data.projectId}, ${data.notes})
  `;
}

export async function updateCalendarEvent(
  id: number,
  data: {
    title: string;
    date: string;
    time: string;
    type: EventType;
    projectId: number | null;
    notes: string;
  }
): Promise<void> {
  await sql`
    UPDATE calendar_events
    SET title = ${data.title}, date = ${data.date}, time = ${data.time || null},
        type = ${data.type}, project_id = ${data.projectId}, notes = ${data.notes}
    WHERE id = ${id}
  `;
}

export async function deleteCalendarEvent(id: number): Promise<void> {
  await sql`DELETE FROM calendar_events WHERE id = ${id}`;
}

export async function getSetting(key: string): Promise<string | null> {
  const { rows } = await sql<{ value: string }>`
    SELECT value FROM settings WHERE key = ${key}
  `;
  return rows[0]?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await sql`
    INSERT INTO settings (key, value) VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = ${value}
  `;
}

export async function getReminderSentToday(): Promise<{ sentAt: string; sentTo: string } | null> {
  const { rows } = await sql<{ sent_at: string; sent_to: string }>`
    SELECT sent_at::text, sent_to FROM reminder_log WHERE sent_date = CURRENT_DATE
  `;
  if (!rows[0]) return null;
  return { sentAt: rows[0].sent_at, sentTo: rows[0].sent_to };
}

export async function markReminderSentToday(sentTo: string): Promise<void> {
  await sql`
    INSERT INTO reminder_log (sent_date, sent_to) VALUES (CURRENT_DATE, ${sentTo})
    ON CONFLICT (sent_date) DO NOTHING
  `;
}
