"use client";

import { useState } from "react";
import { Bell, Send, Loader2 } from "lucide-react";
import type { Project } from "@/lib/types";
import { saveNotifyEmailAction, sendReminderEmailAction } from "@/app/actions";

export default function ReminderBanner({
  dueToday,
  notifyEmail,
  alreadySent,
}: {
  dueToday: Project[];
  notifyEmail: string;
  alreadySent: { sentAt: string; sentTo: string } | null;
}) {
  const [editingEmail, setEditingEmail] = useState(!notifyEmail);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentNow, setSentNow] = useState(false);

  const send = async () => {
    setSending(true);
    setError("");
    const result = await sendReminderEmailAction();
    setSending(false);
    if (result.ok) {
      setSentNow(true);
    } else {
      setError(result.error);
    }
  };

  const sent = alreadySent || sentNow;

  return (
    <div className="banner banner-sage">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div className="banner-head">
          <Bell size={15} /> {dueToday.length} follow-up{dueToday.length > 1 ? "s" : ""} due today
        </div>
        {sent ? (
          <span style={{ fontSize: 12, color: "var(--ink-soft)" }}>
            Sent to {alreadySent?.sentTo || notifyEmail}
          </span>
        ) : (
          !editingEmail && (
            <button className="btn btn-small" onClick={send} disabled={sending} style={{ background: "var(--sage)" }}>
              {sending ? <Loader2 size={12} className="spin" /> : <Send size={12} />}
              {sending ? "Sending…" : "Email reminder"}
            </button>
          )
        )}
      </div>
      <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
        {dueToday.map((p) => (
          <div key={p.id} style={{ fontSize: 12.5 }}>
            <b>{p.name}</b>
            {p.vendor ? ` — with ${p.vendor}` : ""}
          </div>
        ))}
      </div>
      {error && <div style={{ color: "var(--rust)", fontSize: 12, marginTop: 6 }}>{error}</div>}
      {!sent &&
        (editingEmail ? (
          <form
            action={async (formData) => {
              await saveNotifyEmailAction(formData);
              setEditingEmail(false);
            }}
            style={{ display: "flex", gap: 8, marginTop: 8 }}
          >
            <input
              name="email"
              type="email"
              defaultValue={notifyEmail}
              placeholder="Send reminders to…"
              required
              style={{
                fontSize: 12.5,
                padding: "6px 9px",
                border: "1px solid var(--line)",
                borderRadius: 6,
                background: "var(--surface-2)",
              }}
            />
            <button className="btn btn-small" type="submit" style={{ background: "var(--sage)" }}>
              Save
            </button>
          </form>
        ) : (
          <button
            onClick={() => setEditingEmail(true)}
            style={{
              background: "none",
              border: "none",
              color: "var(--ink-soft)",
              fontSize: 11.5,
              padding: 0,
              marginTop: 6,
              textDecoration: "underline",
            }}
          >
            sending to {notifyEmail} · change
          </button>
        ))}
    </div>
  );
}
