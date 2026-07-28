"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as db from "@/lib/queries";
import type { ApprovalStatus, MilestoneStatus, ProjectStatus } from "@/lib/types";

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function strOrNull(formData: FormData, key: string): string | null {
  const value = str(formData, key);
  return value.length ? value : null;
}

export async function createProjectAction(formData: FormData) {
  const project = await db.createProject({
    name: str(formData, "name"),
    location: str(formData, "location"),
    status: str(formData, "status") as ProjectStatus,
    description: str(formData, "description"),
    start_date: strOrNull(formData, "start_date"),
    target_completion_date: strOrNull(formData, "target_completion_date"),
  });
  revalidatePath("/");
  redirect(`/projects/${project.id}`);
}

export async function updateProjectStatusAction(formData: FormData) {
  const id = Number(formData.get("project_id"));
  const status = str(formData, "status") as ProjectStatus;
  await db.updateProjectStatus(id, status);
  revalidatePath("/");
  revalidatePath(`/projects/${id}`);
}

export async function deleteProjectAction(formData: FormData) {
  const id = Number(formData.get("project_id"));
  await db.deleteProject(id);
  revalidatePath("/");
  redirect("/");
}

export async function createMilestoneAction(formData: FormData) {
  const projectId = Number(formData.get("project_id"));
  await db.createMilestone(projectId, {
    title: str(formData, "title"),
    phase: str(formData, "phase"),
    start_date: str(formData, "start_date"),
    end_date: str(formData, "end_date"),
  });
  revalidatePath(`/projects/${projectId}`);
}

export async function updateMilestoneStatusAction(formData: FormData) {
  const id = Number(formData.get("milestone_id"));
  const projectId = Number(formData.get("project_id"));
  const status = str(formData, "status") as MilestoneStatus;
  await db.updateMilestoneStatus(id, status);
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteMilestoneAction(formData: FormData) {
  const id = Number(formData.get("milestone_id"));
  const projectId = Number(formData.get("project_id"));
  await db.deleteMilestone(id);
  revalidatePath(`/projects/${projectId}`);
}

export async function createApprovalAction(formData: FormData) {
  const projectId = Number(formData.get("project_id"));
  await db.createApproval(projectId, {
    name: str(formData, "name"),
    authority: str(formData, "authority"),
    due_date: strOrNull(formData, "due_date"),
    notes: str(formData, "notes"),
  });
  revalidatePath(`/projects/${projectId}`);
}

export async function updateApprovalStatusAction(formData: FormData) {
  const id = Number(formData.get("approval_id"));
  const projectId = Number(formData.get("project_id"));
  const status = str(formData, "status") as ApprovalStatus;
  await db.updateApprovalStatus(id, status);
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteApprovalAction(formData: FormData) {
  const id = Number(formData.get("approval_id"));
  const projectId = Number(formData.get("project_id"));
  await db.deleteApproval(id);
  revalidatePath(`/projects/${projectId}`);
}
