"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as db from "@/lib/queries";
import type { EventType, ProjectStatus } from "@/lib/types";
import { generateSummary } from "@/lib/anthropic";
import { sendFollowUpReminder } from "@/lib/email";
import { geocodeAddress } from "@/lib/geocode";
import { todayISO } from "@/lib/dates";

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function createProjectAction(formData: FormData) {
  const project = await db.createProject({
    name: str(formData, "name"),
    address: str(formData, "address"),
    status: str(formData, "status") as ProjectStatus,
  });
  refresh();
  redirect(`/projects/${project.id}`);
}

export async function updateProjectStatusAction(formData: FormData) {
  const id = Number(formData.get("project_id"));
  const status = str(formData, "status") as ProjectStatus;
  await db.updateProjectStatus(id, status);
  refresh();
}

export async function updateProjectInfoAction(formData: FormData) {
  const id = Number(formData.get("project_id"));
  const currentAddress = str(formData, "current_address");
  const name = str(formData, "name");
  const address = str(formData, "address");
  await db.updateProjectInfo(id, {
    name,
    address,
    clearCoords: address !== currentAddress,
  });
  refresh();
}

export async function deleteProjectAction(formData: FormData) {
  const id = Number(formData.get("project_id"));
  await db.deleteProject(id);
  refresh();
  redirect("/");
}

export async function createUpdateAction(formData: FormData) {
  const projectId = Number(formData.get("project_id"));
  await db.createUpdate(projectId, {
    text: str(formData, "text"),
    nextStep: str(formData, "next_step"),
    timeline: str(formData, "timeline"),
    followUp: str(formData, "follow_up") || null,
    vendor: str(formData, "vendor"),
    author: str(formData, "author") || "Project Manager",
  });
  refresh();
}

export async function updateProjectCoords(id: number, lat: number, lng: number) {
  await db.updateProjectCoords(id, lat, lng);
  refresh();
}

export async function updateProjectPinStyle(
  id: number,
  pinColor: string | null,
  pinShape: string | null
) {
  await db.updateProjectPinStyle(id, pinColor, pinShape);
  refresh();
}

export async function geocodeProjectAction(
  projectId: number,
  address: string
): Promise<{ lat: number; lng: number } | null> {
  const coords = await geocodeAddress(address);
  if (coords) {
    await db.updateProjectCoords(projectId, coords.lat, coords.lng);
    refresh();
  }
  return coords;
}

export async function upsertVendorAction(formData: FormData) {
  await db.upsertVendor({
    name: str(formData, "name"),
    phone: str(formData, "phone"),
    email: str(formData, "email"),
    notes: str(formData, "notes"),
  });
  refresh();
}

export async function saveCalendarEventAction(formData: FormData) {
  const eventId = formData.get("event_id");
  const projectIdRaw = str(formData, "project_id");
  const data = {
    title: str(formData, "title"),
    date: str(formData, "date"),
    time: str(formData, "time"),
    type: str(formData, "type") as EventType,
    projectId: projectIdRaw ? Number(projectIdRaw) : null,
    notes: str(formData, "notes"),
  };
  if (eventId) {
    await db.updateCalendarEvent(Number(eventId), data);
  } else {
    await db.createCalendarEvent(data);
  }
  refresh();
}

export async function deleteCalendarEventAction(formData: FormData) {
  const id = Number(formData.get("event_id"));
  await db.deleteCalendarEvent(id);
  refresh();
}

export async function generateAiSummaryAction(projectId: number): Promise<
  { ok: true; summary: string } | { ok: false; error: string }
> {
  const project = await db.getProject(projectId);
  if (!project) return { ok: false, error: "Project not found." };
  const updates = await db.getUpdates(projectId);
  try {
    const summary = await generateSummary(project, updates);
    await db.saveAiSummary(projectId, summary);
    refresh();
    return { ok: true, summary };
  } catch {
    return { ok: false, error: "Couldn't generate a summary right now — try again in a moment." };
  }
}

export async function saveNotifyEmailAction(formData: FormData) {
  const email = str(formData, "email");
  await db.setSetting("notify_email", email);
  refresh();
}

export async function sendReminderEmailAction(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const email = await db.getSetting("notify_email");
  if (!email) return { ok: false, error: "Add a reminder email address first." };

  const already = await db.getReminderSentToday();
  if (already) return { ok: true };

  const projects = await db.getProjects();
  const dueToday = projects.filter((p) => p.next_follow_up === todayISO());
  if (dueToday.length === 0) return { ok: false, error: "Nothing due today." };

  try {
    await sendFollowUpReminder(email, dueToday);
    await db.markReminderSentToday(email);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false, error: "Couldn't send — check the email service configuration and try again." };
  }
}
