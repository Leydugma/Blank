"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import type { CalendarEvent, EventType, Project } from "@/lib/types";
import { EVENT_TYPES } from "@/lib/types";
import {
  deleteCalendarEventAction,
  saveCalendarEventAction,
} from "@/app/actions";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const EVENT_STYLE: Record<string, { color: string; bg: string }> = {
  Meeting: { color: "var(--structural)", bg: "var(--structural-soft)" },
  "Due date": { color: "var(--rust)", bg: "var(--rust-soft)" },
  Reminder: { color: "var(--ochre)", bg: "var(--ochre-soft)" },
  Other: { color: "var(--sage)", bg: "var(--sage-soft)" },
};
const FOLLOWUP_STYLE = { color: "var(--rust)", bg: "var(--rust-soft)" };

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const startOffset = first.getDay();
  const gridStart = new Date(year, month, 1 - startOffset);
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    cells.push(new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
  }
  return cells;
}

interface CalItem {
  id: string;
  date: string;
  time?: string | null;
  title: string;
  type: string;
  projectId: number | null;
  notes?: string | null;
  virtual?: boolean;
  raw?: CalendarEvent;
}

export default function CalendarClient({
  events,
  projects,
}: {
  events: CalendarEvent[];
  projects: Project[];
}) {
  const today = new Date();
  const todayStr = ymd(today);
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const followUps: CalItem[] = projects
    .filter((p) => p.next_follow_up)
    .map((p) => ({
      id: `followup-${p.id}`,
      date: p.next_follow_up as string,
      title: `Follow up: ${p.name}`,
      type: "Follow-up",
      projectId: p.id,
      virtual: true,
    }));

  const realItems: CalItem[] = events.map((e) => ({
    id: `event-${e.id}`,
    date: e.date,
    time: e.time,
    title: e.title,
    type: e.type,
    projectId: e.project_id,
    notes: e.notes,
    raw: e,
  }));

  const allItems = [...realItems, ...followUps];
  const byDate = new Map<string, CalItem[]>();
  for (const item of allItems) {
    if (!byDate.has(item.date)) byDate.set(item.date, []);
    byDate.get(item.date)!.push(item);
  }

  const cells = buildMonthGrid(cursor.getFullYear(), cursor.getMonth());
  const monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const dayItems = (byDate.get(selectedDate) || []).sort((a, b) =>
    (a.time || "").localeCompare(b.time || "")
  );
  const projectFor = (id: number | null) => (id ? projects.find((p) => p.id === id) : null);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="fx page-title">Calendar</div>
          <div className="page-sub">Meetings, due dates, and every project&rsquo;s follow-up in one place</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            className="cal-nav-btn"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
          >
            <ChevronLeft size={16} />
          </button>
          <div className="fx" style={{ fontSize: 15, fontWeight: 600, minWidth: 150, textAlign: "center" }}>
            {monthLabel}
          </div>
          <button
            className="cal-nav-btn"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
          >
            <ChevronRight size={16} />
          </button>
          <button
            className="cal-nav-btn"
            style={{ width: "auto", padding: "0 10px", fontSize: 12 }}
            onClick={() => {
              setCursor(new Date(today.getFullYear(), today.getMonth(), 1));
              setSelectedDate(todayStr);
            }}
          >
            Today
          </button>
        </div>
      </div>

      <div className="cal-frame">
        <div className="cal-weekdays">
          {WEEKDAYS.map((w) => (
            <div key={w} className="cal-weekday">
              {w}
            </div>
          ))}
        </div>
        <div className="cal-grid">
          {cells.map((d, i) => {
            const dateStr = ymd(d);
            const inMonth = d.getMonth() === cursor.getMonth();
            const items = byDate.get(dateStr) || [];
            const isToday = dateStr === todayStr;
            const isSelected = dateStr === selectedDate;
            return (
              <button
                key={i}
                onClick={() => setSelectedDate(dateStr)}
                className={`cal-cell ${i >= 7 ? "row-2plus" : ""} ${inMonth ? "" : "out-of-month"} ${
                  isSelected ? "selected" : ""
                }`}
              >
                <span className={`cal-day-num ${isToday ? "today" : ""}`}>{d.getDate()}</span>
                {items.slice(0, 2).map((e) => {
                  const style = e.type === "Follow-up" ? FOLLOWUP_STYLE : EVENT_STYLE[e.type] || EVENT_STYLE.Other;
                  return (
                    <div key={e.id} className="cal-event-pill" style={{ color: style.color, background: style.bg }}>
                      {e.title}
                    </div>
                  );
                })}
                {items.length > 2 && <div className="cal-more">+{items.length - 2} more</div>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="cal-day-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
          <div className="fx" style={{ fontSize: 16, fontWeight: 600 }}>
            {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </div>
          {!showForm && (
            <button
              className="btn btn-small"
              onClick={() => {
                setEditingEvent(null);
                setShowForm(true);
              }}
            >
              <Plus size={13} /> Add event
            </button>
          )}
        </div>

        {showForm && (
          <EventForm
            initialDate={selectedDate}
            event={editingEvent}
            projects={projects}
            onCancel={() => {
              setShowForm(false);
              setEditingEvent(null);
            }}
            onDone={() => {
              setShowForm(false);
              setEditingEvent(null);
            }}
          />
        )}

        {dayItems.length === 0 && !showForm ? (
          <div className="muted" style={{ fontSize: 13, textAlign: "center", padding: "16px 0" }}>
            Nothing on the calendar for this day.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: showForm ? 14 : 0 }}>
            {dayItems.map((e) => {
              const style = e.type === "Follow-up" ? FOLLOWUP_STYLE : EVENT_STYLE[e.type] || EVENT_STYLE.Other;
              const proj = projectFor(e.projectId);
              return (
                <div className="cal-event-row" key={e.id}>
                  <div className="cal-event-dot" style={{ background: style.color }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 13.5, fontWeight: 600 }}>{e.title}</span>
                      <span className="cal-event-type-tag" style={{ color: style.color, background: style.bg }}>
                        {e.type}
                      </span>
                      {e.time && <span className="muted" style={{ fontSize: 12 }}>{e.time}</span>}
                    </div>
                    {e.notes && (
                      <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                        {e.notes}
                      </div>
                    )}
                    {proj && (
                      <a
                        href={`/projects/${proj.id}`}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                          marginTop: 4,
                          fontSize: 12,
                          color: "var(--structural)",
                          textDecoration: "underline",
                        }}
                      >
                        <MapPin size={11} /> {proj.name}
                      </a>
                    )}
                  </div>
                  {!e.virtual && e.raw && (
                    <button
                      className="btn-icon"
                      onClick={() => {
                        setEditingEvent(e.raw!);
                        setShowForm(true);
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function EventForm({
  initialDate,
  event,
  projects,
  onCancel,
  onDone,
}: {
  initialDate: string;
  event: CalendarEvent | null;
  projects: Project[];
  onCancel: () => void;
  onDone: () => void;
}) {
  const deleteEvent = async () => {
    if (!event) return;
    const formData = new FormData();
    formData.set("event_id", String(event.id));
    await deleteCalendarEventAction(formData);
    onDone();
  };

  return (
    <div
      style={{
        border: "1px solid var(--line)",
        borderRadius: 12,
        padding: 14,
        marginBottom: 6,
        background: "var(--paper)",
      }}
    >
      <form
        id="event-form"
        action={async (formData) => {
          await saveCalendarEventAction(formData);
          onDone();
        }}
        className="form-grid"
      >
        {event && <input type="hidden" name="event_id" value={event.id} />}
        <div className="field">
          <div className="field-label">Title</div>
          <input name="title" defaultValue={event?.title} required placeholder="e.g. Walkthrough with contractor" />
        </div>
        <div className="form-row">
          <div className="field">
            <div className="field-label">Date</div>
            <input name="date" type="date" defaultValue={event?.date || initialDate} required />
          </div>
          <div className="field">
            <div className="field-label">Time (optional)</div>
            <input name="time" type="time" defaultValue={event?.time || ""} />
          </div>
        </div>
        <div className="form-row">
          <div className="field">
            <div className="field-label">Type</div>
            <select name="type" defaultValue={(event?.type as EventType) || "Meeting"}>
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <div className="field-label">Linked project (optional)</div>
            <select name="project_id" defaultValue={event?.project_id ?? ""}>
              <option value="">None</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <div className="field-label">Notes</div>
          <input name="notes" defaultValue={event?.notes || ""} placeholder="Optional details" />
        </div>
      </form>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <button className="btn" type="submit" form="event-form">
          Save event
        </button>
        <button className="btn-ghost btn" type="button" onClick={onCancel}>
          Cancel
        </button>
        {event && (
          <button
            className="btn-ghost btn"
            style={{ marginLeft: "auto", color: "var(--rust)", borderColor: "color-mix(in srgb, var(--rust) 35%, transparent)" }}
            type="button"
            onClick={deleteEvent}
          >
            <Trash2 size={13} /> Delete
          </button>
        )}
      </div>
    </div>
  );
}
