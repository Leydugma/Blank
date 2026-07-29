"use client";

import { useState } from "react";
import { MapPin, Pencil, Wrench, CalendarClock, Trash2 } from "lucide-react";
import type { Project } from "@/lib/types";
import { PROJECT_STATUSES } from "@/lib/types";
import StatusSelectForm from "./StatusSelectForm";
import { formatDate, isOverdue } from "@/lib/dates";
import {
  deleteProjectAction,
  updateProjectInfoAction,
  updateProjectStatusAction,
} from "@/app/actions";

export default function ProjectInfoPanel({ project }: { project: Project }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const overdue = isOverdue(project.next_follow_up);

  return (
    <div className="detail-panel">
      {editing ? (
        <form
          action={async (formData) => {
            await updateProjectInfoAction(formData);
            setEditing(false);
          }}
          className="form-grid"
        >
          <input type="hidden" name="project_id" value={project.id} />
          <input type="hidden" name="current_address" value={project.address || ""} />
          <div className="field">
            <div className="field-label">Project name</div>
            <input name="name" defaultValue={project.name} required />
          </div>
          <div className="field">
            <div className="field-label">Address / location</div>
            <input name="address" defaultValue={project.address || ""} placeholder="Street, city, state, ZIP" />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-small" type="submit">
              Save
            </button>
            <button className="btn-ghost btn btn-small" type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="detail-head-row">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div className="fx detail-name">{project.name}</div>
              <button className="btn-icon" onClick={() => setEditing(true)}>
                <Pencil size={14} />
              </button>
            </div>
            {project.address && (
              <a
                className="detail-address-link"
                href={`/map?focus=${project.id}`}
              >
                <MapPin size={13} /> {project.address} · view on map
              </a>
            )}
          </div>
          <StatusSelectForm
            action={updateProjectStatusAction}
            hidden={{ project_id: project.id }}
            options={PROJECT_STATUSES}
            current={project.status}
          />
        </div>
      )}

      <div className="mini-stats">
        <div>
          <div className="mini-stat-label">
            <Wrench size={13} /> Sitting with
          </div>
          <div className="mini-stat-value">{project.vendor || "—"}</div>
        </div>
        <div>
          <div className="mini-stat-label">
            <CalendarClock size={13} /> Next follow-up
          </div>
          <div className={`mini-stat-value mono ${overdue ? "alert" : ""}`}>
            {formatDate(project.next_follow_up)}
            {overdue ? " · overdue" : ""}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
        {confirmDelete ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="muted" style={{ fontSize: 12.5 }}>Delete this project and its history?</span>
            <form action={deleteProjectAction} className="inline-form">
              <input type="hidden" name="project_id" value={project.id} />
              <button className="btn btn-small" style={{ background: "var(--rust)" }} type="submit">
                Delete
              </button>
            </form>
            <button className="btn-ghost btn btn-small" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button className="btn-danger-text" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={14} /> Delete project
          </button>
        )}
      </div>
    </div>
  );
}
