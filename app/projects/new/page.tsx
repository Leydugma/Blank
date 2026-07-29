import TopBar from "@/components/TopBar";
import { PROJECT_STATUSES } from "@/lib/types";
import { createProjectAction } from "@/app/actions";

export default function NewProjectPage() {
  return (
    <>
      <TopBar />
      <div className="shell" style={{ maxWidth: 480, margin: "0 auto" }}>
        <div className="fx" style={{ fontSize: 22, fontWeight: 600, marginBottom: 18 }}>
          New project
        </div>
        <form action={createProjectAction} className="panel form-grid">
          <div className="field">
            <div className="field-label">Project name</div>
            <input name="name" required placeholder="e.g. 214 Sycamore Ave — Duplex Rehab" />
          </div>
          <div className="field">
            <div className="field-label">Address / location</div>
            <input name="address" placeholder="Street, city, state" />
          </div>
          <div className="field">
            <div className="field-label">Status</div>
            <select name="status" defaultValue="Planning">
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
            <button className="btn" type="submit">
              Create project
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
