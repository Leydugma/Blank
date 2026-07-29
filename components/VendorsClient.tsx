"use client";

import { useState } from "react";
import { Plus, Phone, Mail, Pencil, AlertTriangle } from "lucide-react";
import type { Project } from "@/lib/types";
import { formatDate, isOverdue } from "@/lib/dates";
import { upsertVendorAction } from "@/app/actions";

interface VendorRow {
  key: string;
  name: string;
  projects: Project[];
  contact: { name: string; phone: string | null; email: string | null; notes: string | null } | null;
}

export default function VendorsClient({ rows }: { rows: VendorRow[] }) {
  const [addingNew, setAddingNew] = useState(false);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="fx page-title">Vendors</div>
          <div className="page-sub">Contact info and every active project tied to each vendor</div>
        </div>
        {!addingNew && (
          <button className="btn" onClick={() => setAddingNew(true)}>
            <Plus size={15} /> Add vendor
          </button>
        )}
      </div>

      {addingNew && (
        <div style={{ marginBottom: 16 }}>
          <VendorForm onDone={() => setAddingNew(false)} onCancel={() => setAddingNew(false)} />
        </div>
      )}

      {rows.length === 0 ? (
        <div className="empty-state">
          <div className="fx">No vendors yet</div>
          <div style={{ fontSize: 13.5 }}>
            Vendors show up here once a project lists who it&rsquo;s sitting with, or add one directly.
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {rows.map((row) => (
            <VendorRowCard key={row.key} row={row} />
          ))}
        </div>
      )}
    </div>
  );
}

function VendorRowCard({ row }: { row: VendorRow }) {
  const [editing, setEditing] = useState(false);
  const overdueCount = row.projects.filter((p) => isOverdue(p.next_follow_up)).length;

  return (
    <div className="vendor-card">
      <div className="vendor-head">
        <div>
          <div className="vendor-name-row">
            <span className="fx vendor-name">{row.name}</span>
            <span className="muted" style={{ fontSize: 11 }}>
              {row.projects.length} project{row.projects.length === 1 ? "" : "s"}
            </span>
            {overdueCount > 0 && (
              <span className="vendor-overdue-flag">
                <AlertTriangle size={10} /> {overdueCount} overdue
              </span>
            )}
          </div>
          {row.contact && !editing && (
            <div className="vendor-contact-row">
              {row.contact.phone && (
                <span>
                  <Phone size={12} /> {row.contact.phone}
                </span>
              )}
              {row.contact.email && (
                <span>
                  <Mail size={12} /> {row.contact.email}
                </span>
              )}
            </div>
          )}
          {row.contact?.notes && !editing && (
            <div className="muted" style={{ fontSize: 12.5, marginTop: 4, fontStyle: "italic" }}>
              {row.contact.notes}
            </div>
          )}
        </div>
        {!editing && (
          <button className="btn-ghost btn btn-small" onClick={() => setEditing(true)}>
            <Pencil size={12} /> {row.contact ? "Edit contact" : "Add contact"}
          </button>
        )}
      </div>

      {editing && (
        <div style={{ marginTop: 12 }}>
          <VendorForm
            initial={{
              name: row.name,
              phone: row.contact?.phone || "",
              email: row.contact?.email || "",
              notes: row.contact?.notes || "",
            }}
            lockName
            onDone={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
        </div>
      )}

      {row.projects.length > 0 && (
        <div className="vendor-projects">
          {row.projects.map((p) => {
            const overdue = isOverdue(p.next_follow_up);
            return (
              <a key={p.id} href={`/projects/${p.id}`} className="vendor-project-row">
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{p.name}</div>
                  {p.next_step && (
                    <div className="muted" style={{ fontSize: 12, marginTop: 1 }}>
                      Next: {p.next_step}
                      {p.timeline ? ` (${p.timeline})` : ""}
                    </div>
                  )}
                </div>
                {p.next_follow_up && (
                  <div
                    className="vendor-project-followup mono"
                    style={{
                      color: overdue ? "var(--rust)" : "var(--ink)",
                      background: overdue ? "var(--rust-soft)" : "var(--structural-soft)",
                    }}
                  >
                    {overdue ? "overdue " : "follow up "}
                    {formatDate(p.next_follow_up)}
                  </div>
                )}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

function VendorForm({
  initial,
  lockName,
  onDone,
  onCancel,
}: {
  initial?: { name: string; phone: string; email: string; notes: string };
  lockName?: boolean;
  onDone: () => void;
  onCancel: () => void;
}) {
  return (
    <form
      action={async (formData) => {
        await upsertVendorAction(formData);
        onDone();
      }}
      className="panel form-grid"
      style={lockName ? { background: "var(--paper)" } : undefined}
    >
      {!lockName && (
        <div className="field">
          <div className="field-label">Vendor name</div>
          <input name="name" defaultValue={initial?.name} required placeholder="e.g. Acme Pest Control" />
        </div>
      )}
      {lockName && <input type="hidden" name="name" value={initial?.name} />}
      <div className="form-row">
        <div className="field">
          <div className="field-label">Phone</div>
          <input name="phone" defaultValue={initial?.phone} placeholder="(555) 555-0100" />
        </div>
        <div className="field">
          <div className="field-label">Email</div>
          <input name="email" defaultValue={initial?.email} placeholder="contact@vendor.com" />
        </div>
      </div>
      <div className="field">
        <div className="field-label">Notes</div>
        <input name="notes" defaultValue={initial?.notes} placeholder="Main rep name, hours, account #, etc." />
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button className="btn" type="submit">
          Save vendor
        </button>
        <button className="btn-ghost btn" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
