"use client";

import { useState } from "react";
import { Plus, Check, X, Clock, User } from "lucide-react";
import type { ProjectUpdate } from "@/lib/types";
import { formatDate, isOverdue } from "@/lib/dates";
import { createUpdateAction } from "@/app/actions";

export default function UpdateLogSection({
  projectId,
  vendor,
  updates,
}: {
  projectId: number;
  vendor: string | null;
  updates: ProjectUpdate[];
}) {
  const [showForm, setShowForm] = useState(false);

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        {!showForm ? (
          <button className="btn" onClick={() => setShowForm(true)}>
            <Plus size={15} /> Log an update
          </button>
        ) : (
          <form
            action={async (formData) => {
              await createUpdateAction(formData);
              setShowForm(false);
            }}
            className="panel form-grid"
          >
            <input type="hidden" name="project_id" value={projectId} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div className="fx" style={{ fontSize: 15, fontWeight: 600 }}>
                New update
              </div>
              <div style={{ fontSize: 12, color: "var(--ink-soft)", display: "flex", alignItems: "center", gap: 5 }}>
                <Clock size={12} /> {formatDate(new Date().toISOString().slice(0, 10))} (auto)
              </div>
            </div>
            <div className="field">
              <div className="field-label">What&rsquo;s the update</div>
              <textarea name="text" rows={3} required placeholder="What happened since the last update?" />
            </div>
            <div className="form-row">
              <div className="field">
                <div className="field-label">Next step</div>
                <input name="next_step" placeholder="e.g. Submit revised site plan" />
              </div>
              <div className="field">
                <div className="field-label">Timeline for next step</div>
                <input name="timeline" placeholder="e.g. within 2 weeks" />
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <div className="field-label">Follow up on</div>
                <input name="follow_up" type="date" />
              </div>
              <div className="field">
                <div className="field-label">Sitting with (vendor/party)</div>
                <input name="vendor" defaultValue={vendor || ""} placeholder="e.g. General contractor" />
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn" type="submit">
                <Check size={14} /> Save update
              </button>
              <button className="btn-ghost btn" type="button" onClick={() => setShowForm(false)}>
                <X size={14} /> Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="fx" style={{ fontSize: 16, fontWeight: 600, marginBottom: 10 }}>
        Update history
      </div>
      {updates.length === 0 ? (
        <div className="empty-state" style={{ padding: 24 }}>
          No updates logged yet.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {updates.map((u) => {
            const overdue = isOverdue(u.follow_up);
            return (
              <div className="update-card" key={u.id}>
                <div className="update-card-head">
                  <span className="mono">
                    <Clock size={12} /> {formatDate(u.date)}
                  </span>
                  <span>
                    <User size={12} /> {u.author || "Project Manager"}
                  </span>
                </div>
                <div className="update-card-text">{u.text}</div>
                {(u.next_step || u.follow_up || u.vendor) && (
                  <div className="update-card-tags">
                    {u.next_step && (
                      <span className="tag">
                        <b>Next step: </b>
                        {u.timeline ? `${u.next_step} (${u.timeline})` : u.next_step}
                      </span>
                    )}
                    {u.follow_up && (
                      <span className={`tag ${overdue ? "alert" : ""}`}>
                        <b>Follow up: </b>
                        {formatDate(u.follow_up)}
                      </span>
                    )}
                    {u.vendor && (
                      <span className="tag">
                        <b>With: </b>
                        {u.vendor}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
