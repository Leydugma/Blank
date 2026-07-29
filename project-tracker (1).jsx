import React, { useState, useEffect, useCallback } from "react";
import { Building2, Plus, ChevronLeft, ChevronRight, Clock, User, MapPin, CalendarClock, Calendar as CalendarIcon, Wrench, AlertTriangle, Check, X, Loader2, Phone, Mail, Sparkles, RefreshCw, Pencil, Map as MapIcon, Send, Bell, Trash2 } from "lucide-react";

// ---------- Design tokens ----------
const COLORS = {
  paper: "#F5F2EA",
  surface: "#FFFFFF",
  ink: "#1B2430",
  inkSoft: "#5B6472",
  line: "#DCD6C9",
  structural: "#2F4858",
  structuralSoft: "#E4EAEC",
  rust: "#B15A2A",
  rustSoft: "#F3E4D8",
  sage: "#5B7553",
  sageSoft: "#E7EDE3",
  ochre: "#B98B1E",
  ochreSoft: "#F3E9D2",
};

const STATUS = {
  Planning: { color: COLORS.ochre, bg: COLORS.ochreSoft },
  "In Progress": { color: COLORS.sage, bg: COLORS.sageSoft },
  "On Hold": { color: COLORS.rust, bg: COLORS.rustSoft },
  Complete: { color: COLORS.structural, bg: COLORS.structuralSoft },
};

const USERS = [
  { id: "leadership", name: "Leadership", role: "viewer", tagline: "View all projects & updates" },
  { id: "pm1", name: "Project Manager 1", role: "editor", tagline: "Add updates & manage projects" },
  { id: "pm2", name: "Project Manager 2", role: "editor", tagline: "Add updates & manage projects" },
];

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function isOverdue(iso) {
  if (!iso) return false;
  return iso < todayISO();
}

function daysUntil(iso) {
  if (!iso) return null;
  const d1 = new Date(todayISO());
  const d2 = new Date(iso);
  return Math.round((d2 - d1) / 86400000);
}

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function vendorKey(name) {
  return (name || "").trim().toLowerCase();
}

// ---------- Storage helpers ----------
async function getJSON(key, shared) {
  try {
    const res = await window.storage.get(key, shared);
    return res ? JSON.parse(res.value) : null;
  } catch (e) {
    return null;
  }
}
async function setJSON(key, value, shared, attempt = 0) {
  try {
    const res = await window.storage.set(key, JSON.stringify(value), shared);
    if (!res) throw new Error("storage.set returned null");
    return true;
  } catch (e) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      return setJSON(key, value, shared, attempt + 1);
    }
    console.error("setJSON failed after retries:", key, e);
    return false;
  }
}
async function deleteKey(key, shared, attempt = 0) {
  try {
    await window.storage.delete(key, shared);
    return true;
  } catch (e) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      return deleteKey(key, shared, attempt + 1);
    }
    console.error("deleteKey failed after retries:", key, e);
    return false;
  }
}

// ---------- AI summary helper ----------
async function callClaude(prompt) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await response.json();
  const text = (data.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
  if (!text) throw new Error("Empty response");
  return text;
}

async function sendReminderEmail(toEmail, dueProjects) {
  const list = dueProjects
    .map((p) => `- ${p.name}${p.address ? ` (${p.address})` : ""} — sitting with ${p.vendor || "n/a"}${p.nextStep ? `; next step: ${p.nextStep}` : ""}`)
    .join("\n");
  const prompt = `Send an email to ${toEmail}. Subject: "Follow-ups due today — ${todayISO()}". Body: a short, professional email listing the following projects that have a follow-up due today, then send it now:\n\n${list}`;
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
      mcp_servers: [{ type: "url", url: "https://gmailmcp.googleapis.com/mcp/v1", name: "gmail-mcp" }],
    }),
  });
  const data = await response.json();
  const usedTool = (data.content || []).some((b) => b.type === "mcp_tool_use");
  if (!usedTool) throw new Error("Email tool wasn't used");
  return true;
}

async function geocodeAddress(address) {
  const tryFetch = async (q) => {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
    const arr = await res.json();
    return arr && arr[0] ? { lat: parseFloat(arr[0].lat), lng: parseFloat(arr[0].lon) } : null;
  };
  let result = await tryFetch(address);
  if (!result && !/usa|united states/i.test(address)) {
    result = await tryFetch(`${address}, USA`);
  }
  return result;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [view, setView] = useState("list"); // list | detail | new | vendors | map | calendar
  const [activeId, setActiveId] = useState(null);
  const [focusMapId, setFocusMapId] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [idx, vdx] = await Promise.all([
      getJSON("projects-index", true),
      getJSON("vendors-index", true),
    ]);
    setProjects(idx || []);
    setVendors(vdx || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user) loadAll();
  }, [user, loadAll]);

  const saveVendors = async (next) => {
    setVendors(next);
    await setJSON("vendors-index", next, true);
  };

  const deleteProject = async (id) => {
    const prevProjects = projects;
    const next = projects.filter((p) => p.id !== id);
    setProjects(next); // optimistic
    const ok = await setJSON("projects-index", next, true);
    if (!ok) {
      setProjects(prevProjects); // revert — the deletion didn't actually persist
      return false;
    }
    // storage can take a moment to settle — verify the deletion actually stuck
    // before telling the person it's done, rather than trusting the write call alone
    await new Promise((r) => setTimeout(r, 900));
    const verify = await getJSON("projects-index", true);
    if (verify && verify.some((p) => p.id === id)) {
      setProjects(prevProjects);
      return false;
    }
    await deleteKey(`project:${id}`, true); // best-effort cleanup of the detail record
    return true;
  };

  if (!user) {
    return <LoginScreen onSelect={setUser} />;
  }

  return (
    <div style={{ minHeight: "100vh", background: COLORS.paper, fontFamily: "'Inter', system-ui, sans-serif", color: COLORS.ink }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500&display=swap');
        * { box-sizing: border-box; }
        body { margin: 0; }
        ::selection { background: ${COLORS.structuralSoft}; }
        button { font-family: inherit; cursor: pointer; }
        input, textarea, select { font-family: inherit; }
        .fx { font-family: 'Fraunces', Georgia, serif; }
        @keyframes spin { to { transform: rotate(360deg) } }
        .spin { animation: spin 1s linear infinite; }
      `}</style>

      <TopBar user={user} view={view} onSwitch={() => setUser(null)}
        onProjects={() => { setView("list"); setActiveId(null); setFocusMapId(null); }}
        onVendors={() => { setView("vendors"); setActiveId(null); setFocusMapId(null); }}
        onMap={() => { setView("map"); setActiveId(null); setFocusMapId(null); }}
        onCalendar={() => { setView("calendar"); setActiveId(null); setFocusMapId(null); }}
      />

      <div style={{ maxWidth: 880, margin: "0 auto", padding: "28px 20px 80px" }}>
        {view === "list" && (
          <ProjectList
            user={user}
            projects={projects}
            loading={loading}
            onOpen={(id) => { setActiveId(id); setView("detail"); }}
            onNew={() => setView("new")}
            onDeleteProject={deleteProject}
          />
        )}
        {view === "new" && (
          <NewProject
            onCancel={() => setView("list")}
            onCreated={async (proj) => {
              const idx = (await getJSON("projects-index", true)) || [];
              const updated = [proj, ...idx];
              await setJSON("projects-index", updated, true);
              setProjects(updated);
              setActiveId(proj.id);
              setView("detail");
            }}
          />
        )}
        {view === "detail" && activeId && (
          <ProjectDetail
            user={user}
            projectId={activeId}
            onBack={() => setView("list")}
            onShowOnMap={(id) => { setFocusMapId(id); setView("map"); }}
            onDeleted={() => { setActiveId(null); setView("list"); }}
            onDeleteProject={deleteProject}
            onSummaryChange={(summary) => {
              setProjects((prev) => {
                const next = prev.map((p) => (p.id === activeId ? { ...p, ...summary } : p));
                setJSON("projects-index", next, true);
                return next;
              });
            }}
          />
        )}
        {view === "vendors" && (
          <VendorsView
            user={user}
            projects={projects}
            vendors={vendors}
            loading={loading}
            onSaveVendors={saveVendors}
            onOpenProject={(id) => { setActiveId(id); setView("detail"); }}
          />
        )}
        {view === "map" && (
          <MapView
            user={user}
            projects={projects}
            focusId={focusMapId}
            onOpenProject={(id) => { setActiveId(id); setView("detail"); }}
            onGeocoded={(id, coords) => {
              setProjects((prev) => {
                const next = prev.map((p) => (p.id === id ? { ...p, ...coords } : p));
                setJSON("projects-index", next, true);
                return next;
              });
            }}
            onStyleChange={(id, style) => {
              setProjects((prev) => {
                const next = prev.map((p) => (p.id === id ? { ...p, ...style } : p));
                setJSON("projects-index", next, true);
                return next;
              });
            }}
          />
        )}
        {view === "calendar" && (
          <CalendarView
            user={user}
            projects={projects}
            onOpenProject={(id) => { setActiveId(id); setView("detail"); }}
          />
        )}
      </div>
    </div>
  );
}

function TopBar({ user, view, onSwitch, onProjects, onVendors, onMap, onCalendar }) {
  const tabActive = view === "map" ? "map" : view === "vendors" ? "vendors" : view === "calendar" ? "calendar" : "projects";
  return (
    <div style={{ background: COLORS.ink, color: "#F5F2EA" }}>
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "16px 20px 0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <button onClick={onProjects} style={{ background: "none", border: "none", color: "inherit", display: "flex", alignItems: "center", gap: 10, padding: 0 }}>
          <Building2 size={20} strokeWidth={1.75} />
          <span className="fx" style={{ fontSize: 18, fontWeight: 600, letterSpacing: 0.2 }}>Horizon Properties</span>
        </button>
        <button onClick={onSwitch} style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.18)", color: "inherit", borderRadius: 8, padding: "6px 12px", fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
          <User size={14} /> {user.name} <span style={{ opacity: 0.55 }}>· switch</span>
        </button>
      </div>
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "14px 20px 0", display: "flex", gap: 22 }}>
        {[["projects", "Projects", onProjects], ["vendors", "Vendors", onVendors], ["map", "Map", onMap], ["calendar", "Calendar", onCalendar]].map(([key, label, fn]) => (
          <button key={key} onClick={fn} style={{
            background: "none", border: "none", color: tabActive === key ? "#F5F2EA" : "#8A93A0",
            fontSize: 13.5, fontWeight: 600, padding: "0 0 12px", borderBottom: tabActive === key ? "2px solid #F5F2EA" : "2px solid transparent",
          }}>{label}</button>
        ))}
      </div>
    </div>
  );
}

function LoginScreen({ onSelect }) {
  return (
    <div style={{ minHeight: "100vh", background: COLORS.ink, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'Inter', system-ui, sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600&display=swap');`}</style>
      <div style={{ width: "100%", maxWidth: 400 }}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <Building2 color="#F5F2EA" size={30} strokeWidth={1.5} style={{ marginBottom: 12 }} />
          <div className="fx" style={{ color: "#F5F2EA", fontSize: 26, fontWeight: 700 }}>Horizon Properties</div>
          <div style={{ color: "#8A93A0", fontSize: 14, marginTop: 6 }}>Choose your account to continue</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {USERS.map((u) => (
            <button
              key={u.id}
              onClick={() => onSelect(u)}
              style={{
                background: "#242E3B", border: "1px solid #38424F", borderRadius: 12,
                padding: "16px 18px", textAlign: "left", color: "#F5F2EA",
                display: "flex", alignItems: "center", justifyContent: "space-between",
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 15 }}>{u.name}</div>
                <div style={{ color: "#8A93A0", fontSize: 12.5, marginTop: 2 }}>{u.tagline}</div>
              </div>
              <span style={{
                fontSize: 10.5, letterSpacing: 0.5, textTransform: "uppercase",
                padding: "3px 8px", borderRadius: 999,
                background: u.role === "viewer" ? "rgba(184,139,30,0.18)" : "rgba(91,117,83,0.22)",
                color: u.role === "viewer" ? "#D9B662" : "#9CBB8F",
              }}>{u.role === "viewer" ? "View only" : "Editor"}</span>
            </button>
          ))}
        </div>
        <div style={{ color: "#5B6472", fontSize: 11.5, textAlign: "center", marginTop: 22, lineHeight: 1.5 }}>
          This is a simple identity switch, not a secured login — anyone with the link can pick any role.
        </div>
      </div>
    </div>
  );
}

function ProjectList({ user, projects, loading, onOpen, onNew, onDeleteProject }) {
  const withFollowUp = projects.filter((p) => p.nextFollowUp);
  const overdue = withFollowUp.filter((p) => isOverdue(p.nextFollowUp)).sort((a, b) => a.nextFollowUp.localeCompare(b.nextFollowUp));
  const dueToday = withFollowUp.filter((p) => p.nextFollowUp === todayISO());
  const [confirmId, setConfirmId] = useState(null);
  const confirmProject = projects.find((p) => p.id === confirmId);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 22 }}>
        <div>
          <div className="fx" style={{ fontSize: 24, fontWeight: 600 }}>Projects</div>
          <div style={{ color: COLORS.inkSoft, fontSize: 13.5, marginTop: 2 }}>{projects.length} project{projects.length === 1 ? "" : "s"} on file</div>
        </div>
        {user.role === "editor" && (
          <button onClick={onNew} style={{
            background: COLORS.structural, color: "#fff", border: "none", borderRadius: 9,
            padding: "10px 16px", fontSize: 13.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 6,
          }}>
            <Plus size={15} /> New project
          </button>
        )}
      </div>

      {dueToday.length > 0 && <TodayReminder dueToday={dueToday} />}

      {overdue.length > 0 && (
        <div style={{ background: COLORS.rustSoft, border: `1px solid ${COLORS.rust}33`, borderRadius: 12, padding: "12px 16px", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, color: COLORS.rust, fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>
            <AlertTriangle size={15} /> {overdue.length} follow-up{overdue.length > 1 ? "s" : ""} overdue
          </div>
          {overdue.map((p) => (
            <button key={p.id} onClick={() => onOpen(p.id)} style={{ background: "none", border: "none", display: "block", textAlign: "left", padding: "2px 0", color: COLORS.ink, fontSize: 13 }}>
              <b>{p.name}</b> — was due {fmtDate(p.nextFollowUp)}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div style={{ color: COLORS.inkSoft, fontSize: 14, padding: 30, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Loader2 size={16} className="spin" /> Loading projects…
        </div>
      ) : projects.length === 0 ? (
        <div style={{ border: `1px dashed ${COLORS.line}`, borderRadius: 14, padding: "40px 20px", textAlign: "center", color: COLORS.inkSoft }}>
          <div className="fx" style={{ fontSize: 17, color: COLORS.ink, marginBottom: 6 }}>No projects yet</div>
          <div style={{ fontSize: 13.5 }}>
            {user.role === "editor" ? "Add your first project to start logging updates." : "Ask a project manager to add the first project."}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              onOpen={() => onOpen(p.id)}
              onDelete={user.role === "editor" ? () => setConfirmId(p.id) : null}
            />
          ))}
        </div>
      )}

      {confirmProject && (
        <ConfirmDialog
          title={`Delete "${confirmProject.name}"?`}
          message="This permanently removes the project, its full update history, and its map pin. This can't be undone."
          confirmLabel="Delete project"
          onCancel={() => setConfirmId(null)}
          onConfirm={async () => {
            const ok = await onDeleteProject(confirmId);
            if (ok) setConfirmId(null);
            return ok;
          }}
        />
      )}
    </div>
  );
}

function TodayReminder({ dueToday }) {
  const [email, setEmail] = useState("");
  const [editingEmail, setEditingEmail] = useState(false);
  const [sentAt, setSentAt] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const settings = await getJSON("settings", true);
      setEmail(settings?.notifyEmail || "");
      const sent = await getJSON(`reminder-sent:${todayISO()}`, true);
      setSentAt(sent?.at || null);
      setLoaded(true);
    })();
  }, []);

  const saveEmail = async (val) => {
    setEmail(val);
    const settings = (await getJSON("settings", true)) || {};
    await setJSON("settings", { ...settings, notifyEmail: val }, true);
    setEditingEmail(false);
  };

  const send = async () => {
    if (!email) { setEditingEmail(true); return; }
    setSending(true);
    setError("");
    try {
      await sendReminderEmail(email, dueToday);
      const at = new Date().toISOString();
      await setJSON(`reminder-sent:${todayISO()}`, { at, to: email }, true);
      setSentAt(at);
    } catch (e) {
      setError("Couldn't send — make sure Gmail is connected, then try again.");
    }
    setSending(false);
  };

  return (
    <div style={{ background: COLORS.sageSoft, border: `1px solid ${COLORS.sage}33`, borderRadius: 12, padding: "12px 16px", marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, color: COLORS.sage, fontWeight: 600, fontSize: 13.5 }}>
          <Bell size={15} /> {dueToday.length} follow-up{dueToday.length > 1 ? "s" : ""} due today
        </div>
        {loaded && (
          sentAt ? (
            <span style={{ fontSize: 12, color: COLORS.inkSoft }}>Sent to {email} at {new Date(sentAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
          ) : (
            <button onClick={send} disabled={sending} style={{
              background: COLORS.sage, color: "#fff", border: "none", borderRadius: 8,
              padding: "6px 12px", fontSize: 12.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, opacity: sending ? 0.6 : 1,
            }}>
              {sending ? <Loader2 size={12} className="spin" /> : <Send size={12} />} {sending ? "Sending…" : "Email reminder"}
            </button>
          )
        )}
      </div>
      <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 3 }}>
        {dueToday.map((p) => (
          <div key={p.id} style={{ fontSize: 12.5, color: COLORS.ink }}><b>{p.name}</b>{p.vendor ? ` — with ${p.vendor}` : ""}</div>
        ))}
      </div>
      {error && <div style={{ color: COLORS.rust, fontSize: 12, marginTop: 6 }}>{error}</div>}
      {loaded && !sentAt && (
        editingEmail || !email ? (
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input defaultValue={email} onBlur={(e) => saveEmail(e.target.value.trim())}
              placeholder="Send reminders to…" style={{ ...inputStyle, fontSize: 12.5, padding: "6px 9px" }} />
          </div>
        ) : (
          <button onClick={() => setEditingEmail(true)} style={{ background: "none", border: "none", color: COLORS.inkSoft, fontSize: 11.5, padding: 0, marginTop: 6, textDecoration: "underline" }}>
            sending to {email} · change
          </button>
        )
      )}
      <div style={{ fontSize: 10.5, color: COLORS.inkSoft, marginTop: 6 }}>
        This only fires when someone opens the app on the due date — it isn't a background scheduler.
      </div>
    </div>
  );
}

function ProjectCard({ project, onOpen, onDelete }) {
  const status = STATUS[project.status] || STATUS.Planning;
  const overdue = isOverdue(project.nextFollowUp);
  const dLeft = daysUntil(project.nextFollowUp);

  return (
    <div onClick={onOpen} style={{
      background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 12,
      padding: 0, textAlign: "left", display: "flex", overflow: "hidden", cursor: "pointer",
    }}>
      <div style={{ width: 6, background: status.color, flexShrink: 0 }} />
      <div style={{ flex: 1, padding: "14px 16px", display: "flex", justifyContent: "space-between", gap: 14, alignItems: "center" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="fx" style={{ fontSize: 15.5, fontWeight: 600 }}>{project.name}</span>
            <span style={{ fontSize: 10.5, letterSpacing: 0.4, textTransform: "uppercase", color: status.color, background: status.bg, padding: "2px 7px", borderRadius: 999, fontWeight: 600 }}>
              {project.status}
            </span>
          </div>
          {project.address && (
            <div style={{ color: COLORS.inkSoft, fontSize: 12.5, marginTop: 3, display: "flex", alignItems: "center", gap: 5 }}>
              <MapPin size={12} /> {project.address}
            </div>
          )}
          {project.vendor && (
            <div style={{ color: COLORS.inkSoft, fontSize: 12.5, marginTop: 2, display: "flex", alignItems: "center", gap: 5 }}>
              <Wrench size={12} /> With {project.vendor}
            </div>
          )}
        </div>
        {project.nextFollowUp && (
          <div style={{
            flexShrink: 0, textAlign: "center", border: `1px solid ${overdue ? COLORS.rust : COLORS.line}`,
            borderRadius: 8, padding: "6px 10px", minWidth: 84,
            background: overdue ? COLORS.rustSoft : COLORS.paper,
          }}>
            <div style={{ fontSize: 9, letterSpacing: 0.6, textTransform: "uppercase", color: overdue ? COLORS.rust : COLORS.inkSoft, fontWeight: 700 }}>
              Follow up
            </div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12.5, fontWeight: 600, color: overdue ? COLORS.rust : COLORS.ink, marginTop: 1 }}>
              {fmtDate(project.nextFollowUp)}
            </div>
            {overdue ? (
              <div style={{ fontSize: 9.5, color: COLORS.rust, marginTop: 1 }}>overdue</div>
            ) : dLeft !== null ? (
              <div style={{ fontSize: 9.5, color: COLORS.inkSoft, marginTop: 1 }}>{dLeft === 0 ? "today" : `in ${dLeft}d`}</div>
            ) : null}
          </div>
        )}
        {onDelete && (
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            style={{ background: "none", border: "none", color: COLORS.inkSoft, padding: 4, flexShrink: 0 }}
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

function NewProject({ onCancel, onCreated }) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [vendor, setVendor] = useState("");
  const [status, setStatus] = useState("Planning");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const proj = {
      id: uid(),
      name: name.trim(),
      address: address.trim(),
      vendor: vendor.trim(),
      status,
      nextStep: "",
      timeline: "",
      nextFollowUp: null,
      createdAt: todayISO(),
    };
    await setJSON(`project:${proj.id}`, { info: proj, updates: [] }, true);
    setSaving(false);
    onCreated(proj);
  };

  return (
    <div>
      <button onClick={onCancel} style={{ background: "none", border: "none", color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 5, fontSize: 13.5, padding: 0, marginBottom: 18 }}>
        <ChevronLeft size={16} /> Back to projects
      </button>
      <div className="fx" style={{ fontSize: 22, fontWeight: 600, marginBottom: 18 }}>New project</div>
      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 14, padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
        <Field label="Project name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 214 Sycamore Ave — Duplex Rehab" style={inputStyle} />
        </Field>
        <Field label="Address / location">
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, city, state" style={inputStyle} />
        </Field>
        <div style={{ display: "flex", gap: 14 }}>
          <div style={{ flex: 1 }}>
            <Field label="Status">
              <select value={status} onChange={(e) => setStatus(e.target.value)} style={inputStyle}>
                {Object.keys(STATUS).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          </div>
          <div style={{ flex: 1 }}>
            <Field label="Currently sitting with (vendor/party)">
              <input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="e.g. Township zoning board" style={inputStyle} />
            </Field>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
          <button onClick={submit} disabled={!name.trim() || saving} style={{
            background: COLORS.structural, color: "#fff", border: "none", borderRadius: 9,
            padding: "10px 18px", fontSize: 13.5, fontWeight: 600, opacity: !name.trim() || saving ? 0.6 : 1,
          }}>
            {saving ? "Creating…" : "Create project"}
          </button>
          <button onClick={onCancel} style={{ background: "none", border: `1px solid ${COLORS.line}`, borderRadius: 9, padding: "10px 18px", fontSize: 13.5, color: COLORS.inkSoft }}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmDialog({ title, message, confirmLabel = "Delete", onConfirm, onCancel }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(27,36,48,0.45)", display: "flex",
      alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20,
    }} onClick={onCancel}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: COLORS.surface, borderRadius: 14, padding: 22, width: "100%", maxWidth: 360,
      }}>
        <div className="fx" style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{title}</div>
        <div style={{ fontSize: 13.5, color: COLORS.inkSoft, lineHeight: 1.5, marginBottom: 14 }}>{message}</div>
        {error && (
          <div style={{ color: COLORS.rust, background: COLORS.rustSoft, borderRadius: 8, padding: "8px 12px", fontSize: 12.5, marginBottom: 14 }}>
            {error}
          </div>
        )}
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={async () => {
              setBusy(true);
              setError("");
              const result = await onConfirm();
              setBusy(false);
              if (result === false) setError("Couldn't delete — check your connection and try again.");
            }}
            disabled={busy}
            style={{
              background: COLORS.rust, color: "#fff", border: "none", borderRadius: 8,
              padding: "9px 16px", fontSize: 13, fontWeight: 600, opacity: busy ? 0.6 : 1,
            }}
          >
            {busy ? "Deleting…" : confirmLabel}
          </button>
          <button onClick={onCancel} style={{ background: "none", border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: "9px 16px", fontSize: 13, color: COLORS.inkSoft }}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.inkSoft, marginBottom: 5, textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</div>
      {children}
    </div>
  );
}

const inputStyle = {
  width: "100%", border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: "9px 11px",
  fontSize: 14, color: COLORS.ink, background: "#FDFCFA", outline: "none",
};

function ProjectDetail({ user, projectId, onBack, onShowOnMap, onDeleted, onDeleteProject, onSummaryChange }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState("");
  const [editingInfo, setEditingInfo] = useState(false);
  const [infoError, setInfoError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const d = await getJSON(`project:${projectId}`, true);
    setData(d);
    setLoading(false);
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  const saveUpdate = async (entry) => {
    const next = {
      info: { ...data.info },
      updates: [{ ...entry, id: uid(), date: todayISO(), author: user.name }, ...(data.updates || [])],
    };
    next.info.vendor = entry.vendor || next.info.vendor;
    next.info.nextStep = entry.nextStep || next.info.nextStep;
    next.info.timeline = entry.timeline || next.info.timeline;
    next.info.nextFollowUp = entry.followUp || null;
    await setJSON(`project:${projectId}`, next, true);
    setData(next);
    setShowForm(false);
    onSummaryChange({
      vendor: next.info.vendor,
      nextStep: next.info.nextStep,
      timeline: next.info.timeline,
      nextFollowUp: next.info.nextFollowUp,
      status: next.info.status,
    });
  };

  const changeStatus = async (status) => {
    const next = { ...data, info: { ...data.info, status } };
    await setJSON(`project:${projectId}`, next, true);
    setData(next);
    onSummaryChange({ status });
  };

  const saveInfo = async ({ name, address }) => {
    const addressChanged = address !== (data.info.address || "");
    const next = {
      ...data,
      info: {
        ...data.info,
        name,
        address,
        // address changed — old map coordinates no longer apply, so clear them for re-locating
        ...(addressChanged ? { lat: null, lng: null } : {}),
      },
    };
    const ok = await setJSON(`project:${projectId}`, next, true);
    if (!ok) {
      setInfoError("Still couldn't save after retrying. Try reloading the app — if it keeps happening, let me know.");
      return;
    }
    setInfoError("");
    setData(next);
    setEditingInfo(false);
    onSummaryChange({ name, address, ...(addressChanged ? { lat: null, lng: null } : {}) });
  };

  const generateSummary = async () => {
    setGenLoading(true);
    setGenError("");
    try {
      const log = (data.updates || [])
        .map((u) => `- ${fmtDate(u.date)} (${u.author}): ${u.text}${u.nextStep ? ` | Next step: ${u.nextStep}${u.timeline ? ` (${u.timeline})` : ""}` : ""}${u.followUp ? ` | Follow up: ${fmtDate(u.followUp)}` : ""}${u.vendor ? ` | With: ${u.vendor}` : ""}`)
        .join("\n");
      const prompt = `You're helping a real estate developer's team prep a quick status brief on one of their projects.

Project: ${data.info.name}
Address: ${data.info.address || "n/a"}
Current status: ${data.info.status}

Update log, newest first:
${log || "(no updates logged yet)"}

Write a plain-text status summary in 3-5 sentences: where things currently stand, what happened most recently, what's blocking or pending, and what the immediate next step is. No markdown, no headers, no bullet points, just prose.`;
      const summary = await callClaude(prompt);
      const next = { ...data, info: { ...data.info, aiSummary: summary, aiSummaryAt: todayISO() } };
      await setJSON(`project:${projectId}`, next, true);
      setData(next);
    } catch (e) {
      setGenError("Couldn't generate a summary right now — try again in a moment.");
    }
    setGenLoading(false);
  };

  if (loading || !data) {
    return <div style={{ color: COLORS.inkSoft, fontSize: 14, padding: 30, textAlign: "center" }}>Loading project…</div>;
  }

  const { info, updates } = data;
  const status = STATUS[info.status] || STATUS.Planning;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 5, fontSize: 13.5, padding: 0 }}>
          <ChevronLeft size={16} /> Back to projects
        </button>
        {user.role === "editor" && (
          <button onClick={() => setConfirmDelete(true)} style={{ background: "none", border: "none", color: COLORS.rust, display: "flex", alignItems: "center", gap: 5, fontSize: 13, padding: 0 }}>
            <Trash2 size={14} /> Delete project
          </button>
        )}
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title={`Delete "${info.name}"?`}
          message="This permanently removes the project, its full update history, and its map pin. This can't be undone."
          confirmLabel="Delete project"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            const ok = await onDeleteProject(projectId);
            if (ok) onDeleted();
            return ok;
          }}
        />
      )}

      <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 14, padding: 20, marginBottom: 16 }}>
        {editingInfo ? (
          <ProjectInfoForm
            initial={{ name: info.name, address: info.address }}
            error={infoError}
            onCancel={() => { setEditingInfo(false); setInfoError(""); }}
            onSave={saveInfo}
          />
        ) : (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div className="fx" style={{ fontSize: 22, fontWeight: 600 }}>{info.name}</div>
              {user.role === "editor" && (
                <button onClick={() => setEditingInfo(true)} style={{ background: "none", border: "none", color: COLORS.inkSoft, padding: 2 }}>
                  <Pencil size={14} />
                </button>
              )}
            </div>
            {info.address && (
              <button onClick={() => onShowOnMap(projectId)} style={{
                background: "none", border: "none", padding: 0, marginTop: 4, color: COLORS.structural,
                fontSize: 13.5, display: "flex", alignItems: "center", gap: 5, textDecoration: "underline", textUnderlineOffset: 2,
              }}>
                <MapPin size={13} /> {info.address} · view on map
              </button>
            )}
          </div>
          {user.role === "editor" ? (
            <select value={info.status} onChange={(e) => changeStatus(e.target.value)} style={{
              ...inputStyle, width: "auto", fontWeight: 600, color: status.color, background: status.bg, border: "none",
            }}>
              {Object.keys(STATUS).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          ) : (
            <span style={{ fontSize: 11.5, letterSpacing: 0.4, textTransform: "uppercase", color: status.color, background: status.bg, padding: "5px 10px", borderRadius: 999, fontWeight: 600 }}>{info.status}</span>
          )}
        </div>
        )}
        <div style={{ display: "flex", gap: 20, marginTop: 14, flexWrap: "wrap" }}>
          <MiniStat icon={<Wrench size={13} />} label="Sitting with" value={info.vendor || "—"} />
          <MiniStat icon={<CalendarClock size={13} />} label="Next follow-up" value={fmtDate(info.nextFollowUp)} alert={isOverdue(info.nextFollowUp)} />
        </div>
      </div>

      <div style={{ background: COLORS.structuralSoft, border: `1px solid ${COLORS.structural}22`, borderRadius: 14, padding: 18, marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 600, fontSize: 13.5, color: COLORS.structural }}>
            <Sparkles size={15} /> AI summary
          </div>
          <button onClick={generateSummary} disabled={genLoading} style={{
            background: "none", border: `1px solid ${COLORS.structural}55`, color: COLORS.structural, borderRadius: 7,
            padding: "5px 10px", fontSize: 12, display: "flex", alignItems: "center", gap: 5, opacity: genLoading ? 0.6 : 1,
          }}>
            {genLoading ? <Loader2 size={12} className="spin" /> : <RefreshCw size={12} />}
            {info.aiSummary ? "Regenerate" : "Generate"}
          </button>
        </div>
        {genError && <div style={{ color: COLORS.rust, fontSize: 12.5, marginBottom: 6 }}>{genError}</div>}
        {info.aiSummary ? (
          <>
            <div style={{ fontSize: 13.5, lineHeight: 1.55, color: COLORS.ink }}>{info.aiSummary}</div>
            <div style={{ fontSize: 11, color: COLORS.inkSoft, marginTop: 8 }}>Generated {fmtDate(info.aiSummaryAt)} from the update log below</div>
          </>
        ) : !genLoading ? (
          <div style={{ fontSize: 13, color: COLORS.inkSoft }}>No summary yet — generate one from the update log below.</div>
        ) : (
          <div style={{ fontSize: 13, color: COLORS.inkSoft }}>Reading the update log and writing a summary…</div>
        )}
      </div>

      {user.role === "editor" && (
        <div style={{ marginBottom: 16 }}>
          {!showForm ? (
            <button onClick={() => setShowForm(true)} style={{
              background: COLORS.structural, color: "#fff", border: "none", borderRadius: 9,
              padding: "10px 16px", fontSize: 13.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 6,
            }}>
              <Plus size={15} /> Log an update
            </button>
          ) : (
            <UpdateForm
              initial={{ vendor: info.vendor }}
              onCancel={() => setShowForm(false)}
              onSave={saveUpdate}
            />
          )}
        </div>
      )}

      <div className="fx" style={{ fontSize: 16, fontWeight: 600, marginBottom: 10 }}>Update history</div>
      {updates.length === 0 ? (
        <div style={{ color: COLORS.inkSoft, fontSize: 13.5, border: `1px dashed ${COLORS.line}`, borderRadius: 12, padding: 24, textAlign: "center" }}>
          No updates logged yet.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {updates.map((u) => <UpdateCard key={u.id} update={u} />)}
        </div>
      )}
    </div>
  );
}

function ProjectInfoForm({ initial, error, onCancel, onSave }) {
  const [name, setName] = useState(initial.name || "");
  const [address, setAddress] = useState(initial.address || "");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    await onSave({ name: name.trim(), address: address.trim() });
    setSaving(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {error && (
        <div style={{ color: COLORS.rust, background: COLORS.rustSoft, borderRadius: 8, padding: "8px 12px", fontSize: 12.5 }}>
          {error}
        </div>
      )}
      <Field label="Project name">
        <input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} />
      </Field>
      <Field label="Address / location">
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, city, state, ZIP" style={inputStyle} />
      </Field>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={submit} disabled={!name.trim() || saving} style={{
          background: COLORS.structural, color: "#fff", border: "none", borderRadius: 8,
          padding: "8px 14px", fontSize: 13, fontWeight: 600, opacity: !name.trim() || saving ? 0.6 : 1,
        }}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button onClick={onCancel} style={{ background: "none", border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: "8px 14px", fontSize: 13, color: COLORS.inkSoft }}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function MiniStat({ icon, label, value, alert }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 5, textTransform: "uppercase", letterSpacing: 0.3, fontWeight: 600 }}>
        {icon} {label}
      </div>
      <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2, color: alert ? COLORS.rust : COLORS.ink, fontFamily: label.includes("follow") ? "'JetBrains Mono', monospace" : "inherit" }}>
        {value}{alert ? " · overdue" : ""}
      </div>
    </div>
  );
}

function UpdateForm({ initial, onCancel, onSave }) {
  const [text, setText] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [timeline, setTimeline] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [vendor, setVendor] = useState(initial?.vendor || "");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!text.trim()) return;
    setSaving(true);
    await onSave({ text: text.trim(), nextStep: nextStep.trim(), timeline: timeline.trim(), followUp: followUp || null, vendor: vendor.trim() });
    setSaving(false);
  };

  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 14, padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div className="fx" style={{ fontSize: 15, fontWeight: 600 }}>New update</div>
        <div style={{ fontSize: 12, color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 5 }}>
          <Clock size={12} /> {fmtDate(todayISO())} (auto)
        </div>
      </div>
      <Field label="What's the update">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="What happened since the last update?" style={{ ...inputStyle, resize: "vertical" }} />
      </Field>
      <div style={{ display: "flex", gap: 14 }}>
        <div style={{ flex: 1 }}>
          <Field label="Next step">
            <input value={nextStep} onChange={(e) => setNextStep(e.target.value)} placeholder="e.g. Submit revised site plan" style={inputStyle} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Timeline for next step">
            <input value={timeline} onChange={(e) => setTimeline(e.target.value)} placeholder="e.g. within 2 weeks" style={inputStyle} />
          </Field>
        </div>
      </div>
      <div style={{ display: "flex", gap: 14 }}>
        <div style={{ flex: 1 }}>
          <Field label="Follow up on">
            <input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} style={inputStyle} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Sitting with (vendor/party)">
            <input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="e.g. General contractor" style={inputStyle} />
          </Field>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 2 }}>
        <button onClick={submit} disabled={!text.trim() || saving} style={{
          background: COLORS.structural, color: "#fff", border: "none", borderRadius: 9,
          padding: "9px 16px", fontSize: 13.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 6,
          opacity: !text.trim() || saving ? 0.6 : 1,
        }}>
          <Check size={14} /> {saving ? "Saving…" : "Save update"}
        </button>
        <button onClick={onCancel} style={{ background: "none", border: `1px solid ${COLORS.line}`, borderRadius: 9, padding: "9px 16px", fontSize: 13.5, color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 6 }}>
          <X size={14} /> Cancel
        </button>
      </div>
    </div>
  );
}

function UpdateCard({ update }) {
  const overdue = isOverdue(update.followUp);
  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 6 }}>
          <Clock size={12} /> {fmtDate(update.date)}
        </div>
        <div style={{ fontSize: 12, color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 5 }}>
          <User size={12} /> {update.author}
        </div>
      </div>
      <div style={{ fontSize: 14, lineHeight: 1.5, marginBottom: update.nextStep || update.followUp || update.vendor ? 10 : 0 }}>
        {update.text}
      </div>
      {(update.nextStep || update.timeline || update.followUp || update.vendor) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, borderTop: `1px solid ${COLORS.line}`, paddingTop: 10 }}>
          {update.nextStep && (
            <Tag label="Next step" value={update.timeline ? `${update.nextStep} (${update.timeline})` : update.nextStep} />
          )}
          {update.followUp && (
            <Tag label="Follow up" value={fmtDate(update.followUp)} alert={overdue} />
          )}
          {update.vendor && (
            <Tag label="With" value={update.vendor} />
          )}
        </div>
      )}
    </div>
  );
}

function Tag({ label, value, alert }) {
  return (
    <div style={{
      fontSize: 12, padding: "4px 9px", borderRadius: 7,
      background: alert ? COLORS.rustSoft : COLORS.paper,
      color: alert ? COLORS.rust : COLORS.ink,
      border: `1px solid ${alert ? COLORS.rust + "40" : COLORS.line}`,
    }}>
      <span style={{ opacity: 0.65, fontWeight: 600 }}>{label}: </span>{value}
    </div>
  );
}

// ---------- Vendors ----------

function VendorsView({ user, projects, vendors, loading, onSaveVendors, onOpenProject }) {
  const [addingNew, setAddingNew] = useState(false);

  // group active projects by vendor name (current "sitting with" field)
  const groups = {};
  projects.forEach((p) => {
    if (!p.vendor) return;
    const key = vendorKey(p.vendor);
    if (!groups[key]) groups[key] = { displayName: p.vendor, projects: [] };
    groups[key].projects.push(p);
  });
  // include directory-only vendors with no active projects
  vendors.forEach((v) => {
    const key = vendorKey(v.name);
    if (!groups[key]) groups[key] = { displayName: v.name, projects: [] };
  });

  const rows = Object.entries(groups)
    .map(([key, g]) => ({
      key,
      name: g.displayName,
      projects: g.projects.sort((a, b) => (a.nextFollowUp || "9999").localeCompare(b.nextFollowUp || "9999")),
      contact: vendors.find((v) => vendorKey(v.name) === key) || null,
    }))
    .sort((a, b) => b.projects.length - a.projects.length || a.name.localeCompare(b.name));

  const addVendor = async (v) => {
    const next = [...vendors.filter((x) => vendorKey(x.name) !== vendorKey(v.name)), v];
    await onSaveVendors(next);
    setAddingNew(false);
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 22 }}>
        <div>
          <div className="fx" style={{ fontSize: 24, fontWeight: 600 }}>Vendors</div>
          <div style={{ color: COLORS.inkSoft, fontSize: 13.5, marginTop: 2 }}>Contact info and every active project tied to each vendor</div>
        </div>
        {user.role === "editor" && !addingNew && (
          <button onClick={() => setAddingNew(true)} style={{
            background: COLORS.structural, color: "#fff", border: "none", borderRadius: 9,
            padding: "10px 16px", fontSize: 13.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 6,
          }}>
            <Plus size={15} /> Add vendor
          </button>
        )}
      </div>

      {addingNew && (
        <VendorForm onCancel={() => setAddingNew(false)} onSave={addVendor} />
      )}

      {loading ? (
        <div style={{ color: COLORS.inkSoft, fontSize: 14, padding: 30, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Loader2 size={16} className="spin" /> Loading vendors…
        </div>
      ) : rows.length === 0 ? (
        <div style={{ border: `1px dashed ${COLORS.line}`, borderRadius: 14, padding: "40px 20px", textAlign: "center", color: COLORS.inkSoft }}>
          <div className="fx" style={{ fontSize: 17, color: COLORS.ink, marginBottom: 6 }}>No vendors yet</div>
          <div style={{ fontSize: 13.5 }}>Vendors show up here once a project lists who it's sitting with, or add one directly.</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {rows.map((r) => (
            <VendorCard key={r.key} row={r} user={user} onOpenProject={onOpenProject} onSaveVendor={addVendor} />
          ))}
        </div>
      )}
    </div>
  );
}

function VendorCard({ row, user, onOpenProject, onSaveVendor }) {
  const [editing, setEditing] = useState(false);
  const overdueCount = row.projects.filter((p) => isOverdue(p.nextFollowUp)).length;

  return (
    <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 12, padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="fx" style={{ fontSize: 16.5, fontWeight: 600 }}>{row.name}</span>
            <span style={{ fontSize: 11, color: COLORS.inkSoft }}>{row.projects.length} project{row.projects.length === 1 ? "" : "s"}</span>
            {overdueCount > 0 && (
              <span style={{ fontSize: 10.5, color: COLORS.rust, background: COLORS.rustSoft, padding: "2px 7px", borderRadius: 999, fontWeight: 600, display: "flex", alignItems: "center", gap: 3 }}>
                <AlertTriangle size={10} /> {overdueCount} overdue
              </span>
            )}
          </div>
          {row.contact && !editing && (
            <div style={{ display: "flex", gap: 16, marginTop: 6, flexWrap: "wrap" }}>
              {row.contact.phone && <span style={{ fontSize: 12.5, color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 5 }}><Phone size={12} /> {row.contact.phone}</span>}
              {row.contact.email && <span style={{ fontSize: 12.5, color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 5 }}><Mail size={12} /> {row.contact.email}</span>}
            </div>
          )}
          {row.contact?.notes && !editing && (
            <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginTop: 4, fontStyle: "italic" }}>{row.contact.notes}</div>
          )}
        </div>
        {user.role === "editor" && !editing && (
          <button onClick={() => setEditing(true)} style={{ background: "none", border: `1px solid ${COLORS.line}`, borderRadius: 7, padding: "5px 10px", fontSize: 12, color: COLORS.inkSoft, display: "flex", alignItems: "center", gap: 5 }}>
            <Pencil size={12} /> {row.contact ? "Edit contact" : "Add contact"}
          </button>
        )}
      </div>

      {editing && (
        <div style={{ marginTop: 12 }}>
          <VendorForm
            initial={{ name: row.name, phone: row.contact?.phone, email: row.contact?.email, notes: row.contact?.notes }}
            lockName
            onCancel={() => setEditing(false)}
            onSave={async (v) => { await onSaveVendor(v); setEditing(false); }}
          />
        </div>
      )}

      {row.projects.length > 0 && (
        <div style={{ marginTop: 12, borderTop: `1px solid ${COLORS.line}`, paddingTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
          {row.projects.map((p) => (
            <button key={p.id} onClick={() => onOpenProject(p.id)} style={{
              background: COLORS.paper, border: `1px solid ${COLORS.line}`, borderRadius: 9, padding: "9px 12px",
              textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap",
            }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>{p.name}</div>
                {p.nextStep && (
                  <div style={{ fontSize: 12, color: COLORS.inkSoft, marginTop: 1 }}>
                    Next: {p.nextStep}{p.timeline ? ` (${p.timeline})` : ""}
                  </div>
                )}
              </div>
              {p.nextFollowUp && (
                <div style={{
                  fontSize: 11.5, fontFamily: "'JetBrains Mono', monospace", fontWeight: 600,
                  color: isOverdue(p.nextFollowUp) ? COLORS.rust : COLORS.ink,
                  background: isOverdue(p.nextFollowUp) ? COLORS.rustSoft : COLORS.structuralSoft,
                  padding: "3px 8px", borderRadius: 6, flexShrink: 0,
                }}>
                  {isOverdue(p.nextFollowUp) ? "overdue " : "follow up "}{fmtDate(p.nextFollowUp)}
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function VendorForm({ initial, lockName, onCancel, onSave }) {
  const [name, setName] = useState(initial?.name || "");
  const [phone, setPhone] = useState(initial?.phone || "");
  const [email, setEmail] = useState(initial?.email || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    await onSave({ name: name.trim(), phone: phone.trim(), email: email.trim(), notes: notes.trim() });
    setSaving(false);
  };

  return (
    <div style={{ background: lockName ? COLORS.paper : COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 12, padding: 16, marginBottom: lockName ? 0 : 16, display: "flex", flexDirection: "column", gap: 12 }}>
      {!lockName && (
        <Field label="Vendor name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Acme Pest Control" style={inputStyle} />
        </Field>
      )}
      <div style={{ display: "flex", gap: 14 }}>
        <div style={{ flex: 1 }}>
          <Field label="Phone">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(555) 555-0100" style={inputStyle} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Email">
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contact@vendor.com" style={inputStyle} />
          </Field>
        </div>
      </div>
      <Field label="Notes">
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Main rep name, hours, account #, etc." style={inputStyle} />
      </Field>
      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={submit} disabled={!name.trim() || saving} style={{
          background: COLORS.structural, color: "#fff", border: "none", borderRadius: 9,
          padding: "9px 16px", fontSize: 13.5, fontWeight: 600, opacity: !name.trim() || saving ? 0.6 : 1,
        }}>
          {saving ? "Saving…" : "Save vendor"}
        </button>
        <button onClick={onCancel} style={{ background: "none", border: `1px solid ${COLORS.line}`, borderRadius: 9, padding: "9px 16px", fontSize: 13.5, color: COLORS.inkSoft }}>
          Cancel
        </button>
      </div>
    </div>
  );
}

// ---------- Map ----------

let leafletLoading = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletLoading) return leafletLoading;
  leafletLoading = new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css";
    document.head.appendChild(link);
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load map library"));
    document.head.appendChild(script);
  });
  return leafletLoading;
}

function pinIconHtml(color, shape) {
  const shadow = "box-shadow:0 1px 4px rgba(0,0,0,0.45);";
  if (shape === "square") {
    return `<div style="width:16px;height:16px;background:${color};border:2px solid #fff;border-radius:3px;${shadow}"></div>`;
  }
  if (shape === "ring") {
    return `<div style="width:16px;height:16px;background:#fff;border:3px solid ${color};border-radius:50%;${shadow}"></div>`;
  }
  if (shape === "diamond") {
    return `<div style="width:16px;height:16px;display:flex;align-items:center;justify-content:center;"><div style="width:11px;height:11px;background:${color};border:2px solid #fff;transform:rotate(45deg);${shadow}"></div></div>`;
  }
  return `<div style="width:16px;height:16px;background:${color};border:2px solid #fff;border-radius:50%;${shadow}"></div>`;
}

const PIN_COLOR_PRESETS = ["#2F4858", "#5B7553", "#B15A2A", "#B98B1E", "#6B4C9A", "#1F7A8C", "#C2185B", "#455A64"];
const PIN_SHAPES = ["dot", "square", "ring", "diamond"];

function MapView({ user, projects, focusId, onOpenProject, onGeocoded, onStyleChange }) {
  const mapRef = React.useRef(null);
  const mapInstanceRef = React.useRef(null);
  const markersLayerRef = React.useRef(null);
  const [ready, setReady] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [failedIds, setFailedIds] = useState([]);
  const [retryTick, setRetryTick] = useState(0);
  const [manualTarget, setManualTarget] = useState("");
  const [previewId, setPreviewId] = useState(null);
  const [editingPinId, setEditingPinId] = useState(null);
  const [placedNote, setPlacedNote] = useState("");
  const clickTimers = React.useRef({});
  const canEdit = user?.role === "editor";

  const withAddress = projects.filter((p) => p.address);
  const needGeocode = withAddress.filter((p) => (p.lat == null || p.lng == null) && !failedIds.includes(p.id));
  const plotted = withAddress.filter((p) => p.lat != null && p.lng != null);
  const noAddress = projects.filter((p) => !p.address);
  const failed = withAddress.filter((p) => failedIds.includes(p.id) && (p.lat == null || p.lng == null));

  // load leaflet once
  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then(() => { if (!cancelled) setReady(true); }).catch((e) => setLoadError(e.message));
    return () => { cancelled = true; };
  }, []);

  // geocode any projects missing coordinates, one at a time (nominatim rate limit)
  useEffect(() => {
    if (!ready || needGeocode.length === 0) return;
    let cancelled = false;
    (async () => {
      setGeocoding(true);
      for (const p of needGeocode) {
        if (cancelled) break;
        try {
          const coords = await geocodeAddress(p.address);
          if (cancelled) break;
          const current = projectsRef.current.find((x) => x.id === p.id);
          const alreadyPlaced = current && current.lat != null && current.lng != null;
          if (coords && !alreadyPlaced) {
            onGeocoded(p.id, coords);
          } else if (!coords && !alreadyPlaced) {
            setFailedIds((prev) => (prev.includes(p.id) ? prev : [...prev, p.id]));
          }
        } catch (e) {
          setFailedIds((prev) => (prev.includes(p.id) ? prev : [...prev, p.id]));
        }
        await new Promise((r) => setTimeout(r, 1100));
      }
      if (!cancelled) setGeocoding(false);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, needGeocode.length, retryTick]);

  const manualTargetRef = React.useRef("");
  useEffect(() => { manualTargetRef.current = manualTarget; }, [manualTarget]);

  const projectsRef = React.useRef(projects);
  useEffect(() => { projectsRef.current = projects; }, [projects]);

  const retryOne = (id) => {
    setFailedIds((prev) => prev.filter((x) => x !== id));
    setRetryTick((t) => t + 1);
  };

  const markerRefs = React.useRef({});

  // init / update map
  useEffect(() => {
    if (!ready || !mapRef.current || !window.L) return;
    const L = window.L;
    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapRef.current, { scrollWheelZoom: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(mapInstanceRef.current);
      markersLayerRef.current = L.layerGroup().addTo(mapInstanceRef.current);
      mapInstanceRef.current.on("click", async (e) => {
        const targetId = manualTargetRef.current;
        if (!targetId) return;
        const proj = projectsRef.current.find((x) => x.id === targetId);
        try {
          await onGeocoded(targetId, { lat: e.latlng.lat, lng: e.latlng.lng });
          setPlacedNote(`Pin saved for ${proj ? proj.name : "project"}`);
          setTimeout(() => setPlacedNote(""), 2500);
        } catch (err) {
          setPlacedNote("Couldn't save that pin — try again.");
          setTimeout(() => setPlacedNote(""), 3000);
        }
        setManualTarget("");
      });
      // the map can be created while its container is still 0-size (e.g. tab
      // just became visible); recalculate size so clicks map to the right lat/lng
      setTimeout(() => mapInstanceRef.current && mapInstanceRef.current.invalidateSize(), 50);
      setTimeout(() => mapInstanceRef.current && mapInstanceRef.current.invalidateSize(), 300);
    }
    markersLayerRef.current.clearLayers();
    markerRefs.current = {};

    if (plotted.length === 0) {
      mapInstanceRef.current.setView([39.8283, -98.5795], 4); // center of US as fallback
      return;
    }

    const bounds = [];
    plotted.forEach((p) => {
      const color = p.pinColor || (STATUS[p.status] || STATUS.Planning).color;
      const shape = p.pinShape || "dot";
      const icon = L.divIcon({
        className: "",
        html: pinIconHtml(color, shape),
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      const marker = L.marker([p.lat, p.lng], { icon, draggable: canEdit }).addTo(markersLayerRef.current);
      marker.bindTooltip(`${p.name}${p.nextFollowUp ? ` · follow up ${fmtDate(p.nextFollowUp)}` : ""}`, { direction: "top" });
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        clearTimeout(clickTimers.current[p.id]);
        clickTimers.current[p.id] = setTimeout(() => setPreviewId(p.id), 230);
      });
      marker.on("dblclick", (e) => {
        L.DomEvent.stopPropagation(e);
        clearTimeout(clickTimers.current[p.id]);
        setPreviewId(null);
        onOpenProject(p.id);
      });
      marker.on("contextmenu", (e) => {
        L.DomEvent.stopPropagation(e);
        if (e.originalEvent) e.originalEvent.preventDefault();
        if (canEdit) setEditingPinId(p.id);
      });
      if (canEdit) {
        marker.on("dragend", (e) => {
          const pos = e.target.getLatLng();
          onGeocoded(p.id, { lat: pos.lat, lng: pos.lng });
        });
      }
      markerRefs.current[p.id] = marker;
      bounds.push([p.lat, p.lng]);
    });

    const focusProj = focusId ? plotted.find((p) => p.id === focusId) : null;
    if (focusProj) {
      mapInstanceRef.current.setView([focusProj.lat, focusProj.lng], 16);
      const m = markerRefs.current[focusProj.id];
      if (m) setTimeout(() => m.openTooltip(), 250);
    } else if (bounds.length === 1) {
      mapInstanceRef.current.setView(bounds[0], 13);
    } else {
      mapInstanceRef.current.fitBounds(bounds, { padding: [30, 30] });
    }
  }, [ready, plotted, onOpenProject, canEdit, focusId]);

  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <div className="fx" style={{ fontSize: 24, fontWeight: 600 }}>Map</div>
        <div style={{ color: COLORS.inkSoft, fontSize: 13.5, marginTop: 2 }}>
          Click a pin for a quick preview · double-click to open the project{canEdit ? " · right-click to edit its color & style" : ""}
        </div>
      </div>

      {loadError && (
        <div style={{ color: COLORS.rust, fontSize: 13, marginBottom: 12 }}>{loadError}</div>
      )}

      {focusId && !plotted.some((p) => p.id === focusId) && (
        <div style={{ color: COLORS.inkSoft, fontSize: 12.5, marginBottom: 12 }}>
          {failedIds.includes(focusId)
            ? "That project couldn't be located automatically — see below to place its pin by hand."
            : "Locating that project's address…"}
        </div>
      )}

      {canEdit && (
        <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 12, padding: "10px 14px", marginBottom: 14, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.inkSoft }}>Place or move a pin by hand:</span>
          <select
            value={manualTarget}
            onChange={(e) => setManualTarget(e.target.value)}
            style={{ ...inputStyle, width: "auto", fontSize: 12.5, padding: "6px 9px" }}
          >
            <option value="">Choose a project…</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {manualTarget ? (
            <span style={{ fontSize: 12, color: COLORS.structural, fontWeight: 600 }}>Click anywhere on the map to drop the pin</span>
          ) : (
            <span style={{ fontSize: 11.5, color: COLORS.inkSoft }}>or just drag any existing pin to reposition it</span>
          )}
        </div>
      )}

      {placedNote && (
        <div style={{ background: COLORS.sageSoft, border: `1px solid ${COLORS.sage}44`, color: COLORS.sage, borderRadius: 10, padding: "8px 14px", marginBottom: 12, fontSize: 12.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}>
          <Check size={14} /> {placedNote}
        </div>
      )}

      <div style={{ background: COLORS.surface, border: `1px solid ${manualTarget ? COLORS.structural : COLORS.line}`, borderRadius: 14, overflow: "hidden", marginBottom: 14 }}>
        <div ref={mapRef} style={{ height: 440, width: "100%", background: COLORS.paper, cursor: manualTarget ? "crosshair" : "" }} />
      </div>

      {previewId && (() => {
        const p = projects.find((x) => x.id === previewId);
        if (!p) return null;
        const status = STATUS[p.status] || STATUS.Planning;
        return (
          <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 12, padding: 16, marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="fx" style={{ fontSize: 15.5, fontWeight: 600 }}>{p.name}</span>
                  <span style={{ fontSize: 10.5, letterSpacing: 0.4, textTransform: "uppercase", color: status.color, background: status.bg, padding: "2px 7px", borderRadius: 999, fontWeight: 600 }}>{p.status}</span>
                </div>
                {p.address && <div style={{ color: COLORS.inkSoft, fontSize: 12.5, marginTop: 4, display: "flex", alignItems: "center", gap: 5 }}><MapPin size={12} /> {p.address}</div>}
              </div>
              <button onClick={() => setPreviewId(null)} style={{ background: "none", border: "none", color: COLORS.inkSoft, padding: 2 }}><X size={16} /></button>
            </div>
            <div style={{ display: "flex", gap: 16, marginTop: 10, flexWrap: "wrap" }}>
              {p.vendor && <span style={{ fontSize: 12.5, color: COLORS.inkSoft }}><b style={{ color: COLORS.ink }}>With:</b> {p.vendor}</span>}
              {p.nextStep && <span style={{ fontSize: 12.5, color: COLORS.inkSoft }}><b style={{ color: COLORS.ink }}>Next:</b> {p.nextStep}{p.timeline ? ` (${p.timeline})` : ""}</span>}
              {p.nextFollowUp && (
                <span style={{ fontSize: 12.5, color: isOverdue(p.nextFollowUp) ? COLORS.rust : COLORS.inkSoft }}>
                  <b style={{ color: isOverdue(p.nextFollowUp) ? COLORS.rust : COLORS.ink }}>Follow up:</b> {fmtDate(p.nextFollowUp)}{isOverdue(p.nextFollowUp) ? " · overdue" : ""}
                </span>
              )}
            </div>
            <button onClick={() => { setPreviewId(null); onOpenProject(p.id); }} style={{
              marginTop: 12, background: COLORS.structural, color: "#fff", border: "none", borderRadius: 8,
              padding: "7px 14px", fontSize: 12.5, fontWeight: 600,
            }}>
              Open full project
            </button>
          </div>
        );
      })()}

      {geocoding && (
        <div style={{ color: COLORS.inkSoft, fontSize: 12.5, display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
          <Loader2 size={13} className="spin" /> Locating addresses on the map…
        </div>
      )}

      {failed.length > 0 && (
        <div style={{ background: COLORS.rustSoft, border: `1px solid ${COLORS.rust}33`, borderRadius: 12, padding: "12px 16px", marginBottom: 14 }}>
          <div style={{ color: COLORS.rust, fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
            Couldn't place these on the map — the address may need to be more specific (street, city, state, ZIP):
          </div>
          {failed.map((p) => (
            <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "4px 0", fontSize: 12.5, gap: 8 }}>
              <span>{p.name} — <span style={{ color: COLORS.inkSoft }}>{p.address}</span></span>
              <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                <button onClick={() => retryOne(p.id)} style={{ background: "none", border: `1px solid ${COLORS.rust}55`, color: COLORS.rust, borderRadius: 6, padding: "3px 9px", fontSize: 11.5 }}>
                  Retry
                </button>
                {canEdit && (
                  <button onClick={() => setManualTarget(p.id)} style={{ background: "none", border: `1px solid ${COLORS.structural}55`, color: COLORS.structural, borderRadius: 6, padding: "3px 9px", fontSize: 11.5 }}>
                    Place manually
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {noAddress.length > 0 && (
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft }}>
          No address on file, so not shown on the map: {noAddress.map((p) => p.name).join(", ")}
        </div>
      )}

      {editingPinId && (() => {
        const p = projects.find((x) => x.id === editingPinId);
        if (!p) return null;
        return (
          <PinStyleEditor
            project={p}
            onClose={() => setEditingPinId(null)}
            onSave={(style) => { onStyleChange(p.id, style); setEditingPinId(null); }}
            onReset={() => { onStyleChange(p.id, { pinColor: null, pinShape: null }); setEditingPinId(null); }}
          />
        );
      })()}
    </div>
  );
}

function PinStyleEditor({ project, onClose, onSave, onReset }) {
  const defaultColor = (STATUS[project.status] || STATUS.Planning).color;
  const [color, setColor] = useState(project.pinColor || defaultColor);
  const [shape, setShape] = useState(project.pinShape || "dot");

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(27,36,48,0.45)", display: "flex",
      alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20,
    }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: COLORS.surface, borderRadius: 14, padding: 22, width: "100%", maxWidth: 360,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div className="fx" style={{ fontSize: 16, fontWeight: 600 }}>Pin style — {project.name}</div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.inkSoft, padding: 2 }}><X size={16} /></button>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
          <div dangerouslySetInnerHTML={{ __html: pinIconHtml(color, shape) }} style={{ transform: "scale(2.2)" }} />
        </div>

        <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.inkSoft, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.3 }}>Color</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          {PIN_COLOR_PRESETS.map((c) => (
            <button key={c} onClick={() => setColor(c)} style={{
              width: 28, height: 28, borderRadius: "50%", background: c, cursor: "pointer",
              border: color === c ? `3px solid ${COLORS.ink}` : "2px solid #fff", boxShadow: "0 0 0 1px " + COLORS.line,
            }} />
          ))}
          <label style={{ width: 28, height: 28, borderRadius: "50%", overflow: "hidden", border: `2px solid ${COLORS.line}`, position: "relative", cursor: "pointer" }}>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ position: "absolute", inset: -4, border: "none", padding: 0, cursor: "pointer" }} />
          </label>
        </div>

        <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.inkSoft, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.3 }}>Style</div>
        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {PIN_SHAPES.map((s) => (
            <button key={s} onClick={() => setShape(s)} style={{
              flex: 1, padding: "8px 0", borderRadius: 8, textAlign: "center",
              border: shape === s ? `2px solid ${COLORS.structural}` : `1px solid ${COLORS.line}`,
              background: shape === s ? COLORS.structuralSoft : COLORS.paper,
            }}>
              <div dangerouslySetInnerHTML={{ __html: pinIconHtml(color, s) }} style={{ display: "flex", justifyContent: "center", marginBottom: 3 }} />
              <div style={{ fontSize: 10.5, color: COLORS.inkSoft, textTransform: "capitalize" }}>{s}</div>
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => onSave({ pinColor: color, pinShape: shape })} style={{
            flex: 1, background: COLORS.structural, color: "#fff", border: "none", borderRadius: 8,
            padding: "9px 0", fontSize: 13, fontWeight: 600,
          }}>
            Save
          </button>
          <button onClick={onReset} style={{ flex: 1, background: "none", border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: "9px 0", fontSize: 13, color: COLORS.inkSoft }}>
            Reset to default
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- Calendar ----------

const EVENT_TYPES = {
  Meeting: { color: COLORS.structural, bg: COLORS.structuralSoft },
  "Due date": { color: COLORS.rust, bg: COLORS.rustSoft },
  Reminder: { color: COLORS.ochre, bg: COLORS.ochreSoft },
  Other: { color: COLORS.sage, bg: COLORS.sageSoft },
};
const FOLLOWUP_STYLE = { color: COLORS.rust, bg: COLORS.rustSoft };
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const startOffset = first.getDay();
  const gridStart = new Date(year, month, 1 - startOffset);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    cells.push(d);
  }
  return cells;
}

function CalendarView({ user, projects, onOpenProject }) {
  const canEdit = user?.role === "editor";
  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(ymd(today));
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const list = await getJSON("calendar-events", true);
    setEvents(list || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const persist = async (next) => {
    setEvents(next);
    await setJSON("calendar-events", next, true);
  };

  const saveEvent = async (entry) => {
    const exists = events.some((e) => e.id === entry.id);
    const next = exists ? events.map((e) => (e.id === entry.id ? entry : e)) : [...events, entry];
    await persist(next);
    setShowForm(false);
    setEditingEvent(null);
  };

  const deleteEvent = async (id) => {
    await persist(events.filter((e) => e.id !== id));
    setShowForm(false);
    setEditingEvent(null);
  };

  // follow-up due dates pulled live from each project — read-only here, edited from the project itself
  const followUps = projects
    .filter((p) => p.nextFollowUp)
    .map((p) => ({
      id: `followup-${p.id}`,
      date: p.nextFollowUp,
      title: `Follow up: ${p.name}`,
      type: "Follow-up",
      projectId: p.id,
      virtual: true,
    }));

  const allItems = [...events, ...followUps];
  const byDate = {};
  allItems.forEach((e) => {
    if (!byDate[e.date]) byDate[e.date] = [];
    byDate[e.date].push(e);
  });

  const cells = buildMonthGrid(cursor.getFullYear(), cursor.getMonth());
  const monthLabel = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const todayStr = ymd(today);

  const dayItems = (byDate[selectedDate] || []).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  const projectFor = (id) => projects.find((p) => p.id === id);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
        <div>
          <div className="fx" style={{ fontSize: 24, fontWeight: 600 }}>Calendar</div>
          <div style={{ color: COLORS.inkSoft, fontSize: 13.5, marginTop: 2 }}>Meetings, due dates, and every project's follow-up in one place</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} style={navBtnStyle}><ChevronLeft size={16} /></button>
          <div className="fx" style={{ fontSize: 15, fontWeight: 600, minWidth: 150, textAlign: "center" }}>{monthLabel}</div>
          <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} style={navBtnStyle}><ChevronRight size={16} /></button>
          <button onClick={() => { setCursor(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedDate(todayStr); }} style={{ ...navBtnStyle, width: "auto", padding: "0 10px", fontSize: 12 }}>Today</button>
        </div>
      </div>

      {loading ? (
        <div style={{ color: COLORS.inkSoft, fontSize: 14, padding: 30, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Loader2 size={16} className="spin" /> Loading calendar…
        </div>
      ) : (
        <>
          <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 14, overflow: "hidden", marginBottom: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderBottom: `1px solid ${COLORS.line}` }}>
              {WEEKDAYS.map((w) => (
                <div key={w} style={{ padding: "8px 6px", fontSize: 11, fontWeight: 700, color: COLORS.inkSoft, textAlign: "center", letterSpacing: 0.4 }}>{w}</div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
              {cells.map((d, i) => {
                const dateStr = ymd(d);
                const inMonth = d.getMonth() === cursor.getMonth();
                const items = byDate[dateStr] || [];
                const isToday = dateStr === todayStr;
                const isSelected = dateStr === selectedDate;
                return (
                  <button key={i} onClick={() => setSelectedDate(dateStr)} style={{
                    background: isSelected ? COLORS.structuralSoft : "transparent",
                    border: "none", borderRight: (i % 7 !== 6) ? `1px solid ${COLORS.line}` : "none",
                    borderTop: i >= 7 ? `1px solid ${COLORS.line}` : "none",
                    padding: "6px 5px", minHeight: 64, textAlign: "left", display: "flex", flexDirection: "column", gap: 2,
                    opacity: inMonth ? 1 : 0.35, cursor: "pointer",
                  }}>
                    <span style={{
                      fontSize: 11.5, fontWeight: isToday ? 700 : 500, color: isToday ? "#fff" : COLORS.ink,
                      background: isToday ? COLORS.structural : "transparent",
                      width: 18, height: 18, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                    }}>{d.getDate()}</span>
                    {items.slice(0, 2).map((e) => {
                      const style = e.type === "Follow-up" ? FOLLOWUP_STYLE : (EVENT_TYPES[e.type] || EVENT_TYPES.Other);
                      return (
                        <div key={e.id} style={{ fontSize: 9.5, color: style.color, background: style.bg, borderRadius: 4, padding: "1px 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {e.title}
                        </div>
                      );
                    })}
                    {items.length > 2 && <div style={{ fontSize: 9, color: COLORS.inkSoft }}>+{items.length - 2} more</div>}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 14, padding: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
              <div className="fx" style={{ fontSize: 16, fontWeight: 600 }}>
                {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
              </div>
              {canEdit && !showForm && (
                <button onClick={() => { setEditingEvent(null); setShowForm(true); }} style={{
                  background: COLORS.structural, color: "#fff", border: "none", borderRadius: 8,
                  padding: "7px 12px", fontSize: 12.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 5,
                }}>
                  <Plus size={13} /> Add event
                </button>
              )}
            </div>

            {showForm && (
              <EventForm
                initialDate={selectedDate}
                event={editingEvent}
                projects={projects}
                onCancel={() => { setShowForm(false); setEditingEvent(null); }}
                onSave={saveEvent}
                onDelete={editingEvent ? () => deleteEvent(editingEvent.id) : null}
              />
            )}

            {dayItems.length === 0 && !showForm ? (
              <div style={{ color: COLORS.inkSoft, fontSize: 13, textAlign: "center", padding: "16px 0" }}>Nothing on the calendar for this day.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: showForm ? 14 : 0 }}>
                {dayItems.map((e) => {
                  const style = e.type === "Follow-up" ? FOLLOWUP_STYLE : (EVENT_TYPES[e.type] || EVENT_TYPES.Other);
                  const proj = e.projectId ? projectFor(e.projectId) : null;
                  return (
                    <div key={e.id} style={{ display: "flex", alignItems: "flex-start", gap: 10, border: `1px solid ${COLORS.line}`, borderRadius: 10, padding: "10px 12px" }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: style.color, marginTop: 5, flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontSize: 13.5, fontWeight: 600 }}>{e.title}</span>
                          <span style={{ fontSize: 10, textTransform: "uppercase", letterSpacing: 0.3, color: style.color, background: style.bg, padding: "1px 6px", borderRadius: 999, fontWeight: 600 }}>{e.type}</span>
                          {e.time && <span style={{ fontSize: 12, color: COLORS.inkSoft }}>{e.time}</span>}
                        </div>
                        {e.notes && <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginTop: 3 }}>{e.notes}</div>}
                        {proj && (
                          <button onClick={() => onOpenProject(proj.id)} style={{ background: "none", border: "none", padding: 0, marginTop: 4, fontSize: 12, color: COLORS.structural, textDecoration: "underline", display: "flex", alignItems: "center", gap: 4 }}>
                            <MapPin size={11} /> {proj.name}
                          </button>
                        )}
                      </div>
                      {canEdit && !e.virtual && (
                        <button onClick={() => { setEditingEvent(e); setShowForm(true); }} style={{ background: "none", border: "none", color: COLORS.inkSoft, padding: 4, flexShrink: 0 }}>
                          <Pencil size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

const navBtnStyle = {
  background: COLORS.surface, border: `1px solid ${COLORS.line}`, borderRadius: 8,
  width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.ink,
};

function EventForm({ initialDate, event, projects, onCancel, onSave, onDelete }) {
  const [title, setTitle] = useState(event?.title || "");
  const [date, setDate] = useState(event?.date || initialDate);
  const [time, setTime] = useState(event?.time || "");
  const [type, setType] = useState(event?.type || "Meeting");
  const [projectId, setProjectId] = useState(event?.projectId || "");
  const [notes, setNotes] = useState(event?.notes || "");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!title.trim() || !date) return;
    setSaving(true);
    await onSave({
      id: event?.id || uid(),
      title: title.trim(),
      date,
      time: time || "",
      type,
      projectId: projectId || "",
      notes: notes.trim(),
    });
    setSaving(false);
  };

  return (
    <div style={{ border: `1px solid ${COLORS.line}`, borderRadius: 12, padding: 14, marginBottom: 6, display: "flex", flexDirection: "column", gap: 10, background: COLORS.paper }}>
      <Field label="Title">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Walkthrough with contractor" style={inputStyle} />
      </Field>
      <div style={{ display: "flex", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Time (optional)">
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} style={inputStyle} />
          </Field>
        </div>
      </div>
      <div style={{ display: "flex", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <Field label="Type">
            <select value={type} onChange={(e) => setType(e.target.value)} style={inputStyle}>
              {Object.keys(EVENT_TYPES).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Linked project (optional)">
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} style={inputStyle}>
              <option value="">None</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>
      </div>
      <Field label="Notes">
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional details" style={inputStyle} />
      </Field>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={submit} disabled={!title.trim() || saving} style={{
          background: COLORS.structural, color: "#fff", border: "none", borderRadius: 8,
          padding: "8px 14px", fontSize: 13, fontWeight: 600, opacity: !title.trim() || saving ? 0.6 : 1,
        }}>
          {saving ? "Saving…" : "Save event"}
        </button>
        <button onClick={onCancel} style={{ background: "none", border: `1px solid ${COLORS.line}`, borderRadius: 8, padding: "8px 14px", fontSize: 13, color: COLORS.inkSoft }}>
          Cancel
        </button>
        {onDelete && (
          <button onClick={onDelete} style={{ marginLeft: "auto", background: "none", border: `1px solid ${COLORS.rust}55`, color: COLORS.rust, borderRadius: 8, padding: "8px 14px", fontSize: 13, display: "flex", alignItems: "center", gap: 5 }}>
            <Trash2 size={13} /> Delete
          </button>
        )}
      </div>
    </div>
  );
}
