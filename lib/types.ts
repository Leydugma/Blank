export type ProjectStatus =
  | "planning"
  | "approvals"
  | "construction"
  | "complete"
  | "on_hold";

export type MilestoneStatus = "not_started" | "in_progress" | "complete" | "delayed";

export type ApprovalStatus =
  | "not_started"
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected";

export const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: "planning", label: "Planning" },
  { value: "approvals", label: "Approvals" },
  { value: "construction", label: "Construction" },
  { value: "complete", label: "Complete" },
  { value: "on_hold", label: "On Hold" },
];

export const MILESTONE_STATUSES: { value: MilestoneStatus; label: string }[] = [
  { value: "not_started", label: "Not Started" },
  { value: "in_progress", label: "In Progress" },
  { value: "complete", label: "Complete" },
  { value: "delayed", label: "Delayed" },
];

export const APPROVAL_STATUSES: { value: ApprovalStatus; label: string }[] = [
  { value: "not_started", label: "Not Started" },
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under Review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export interface Project {
  id: number;
  name: string;
  location: string | null;
  status: ProjectStatus;
  description: string | null;
  start_date: string | null;
  target_completion_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Milestone {
  id: number;
  project_id: number;
  title: string;
  phase: string | null;
  start_date: string;
  end_date: string;
  status: MilestoneStatus;
  sort_order: number;
}

export interface Approval {
  id: number;
  project_id: number;
  name: string;
  authority: string | null;
  status: ApprovalStatus;
  due_date: string | null;
  submitted_date: string | null;
  decision_date: string | null;
  notes: string | null;
  sort_order: number;
}

export interface ProjectWithDetails extends Project {
  milestones: Milestone[];
  approvals: Approval[];
}
