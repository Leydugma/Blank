export type ProjectStatus = "Planning" | "In Progress" | "On Hold" | "Complete";

export const PROJECT_STATUSES: ProjectStatus[] = [
  "Planning",
  "In Progress",
  "On Hold",
  "Complete",
];

export type EventType = "Meeting" | "Due date" | "Reminder" | "Other";

export const EVENT_TYPES: EventType[] = ["Meeting", "Due date", "Reminder", "Other"];

export const PIN_COLOR_PRESETS = [
  "#2F4858",
  "#5B7553",
  "#B15A2A",
  "#B98B1E",
  "#6B4C9A",
  "#1F7A8C",
  "#C2185B",
  "#455A64",
];

export const PIN_SHAPES = ["dot", "square", "ring", "diamond"] as const;
export type PinShape = (typeof PIN_SHAPES)[number];

export interface Project {
  id: number;
  name: string;
  address: string | null;
  status: ProjectStatus;
  vendor: string | null;
  next_step: string | null;
  timeline: string | null;
  next_follow_up: string | null;
  ai_summary: string | null;
  ai_summary_at: string | null;
  lat: number | null;
  lng: number | null;
  pin_color: string | null;
  pin_shape: PinShape | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectUpdate {
  id: number;
  project_id: number;
  text: string;
  next_step: string | null;
  timeline: string | null;
  follow_up: string | null;
  vendor: string | null;
  author: string | null;
  date: string;
}

export interface Vendor {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
}

export interface CalendarEvent {
  id: number;
  title: string;
  date: string;
  time: string | null;
  type: EventType;
  project_id: number | null;
  notes: string | null;
}
