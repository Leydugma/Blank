import SiteHeader from "@/components/SiteHeader";
import { PROJECT_STATUSES } from "@/lib/types";
import { createProjectAction } from "@/app/actions";

export default function NewProjectPage() {
  return (
    <>
      <SiteHeader />
      <div className="shell" style={{ maxWidth: 640 }}>
        <h1 style={{ fontSize: 26, fontStyle: "italic", marginBottom: 20 }}>
          Register a New Project
        </h1>
        <form action={createProjectAction} className="panel form-grid">
          <div className="field">
            <label htmlFor="name">Project name</label>
            <input id="name" name="name" required placeholder="e.g. Harbor Point Residences" />
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="location">Location</label>
              <input id="location" name="location" placeholder="e.g. 400 Harbor St, Elmswick" />
            </div>
            <div className="field">
              <label htmlFor="status">Starting phase</label>
              <select id="status" name="status" defaultValue="planning">
                {PROJECT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="start_date">Start date</label>
              <input id="start_date" name="start_date" type="date" />
            </div>
            <div className="field">
              <label htmlFor="target_completion_date">Target completion</label>
              <input id="target_completion_date" name="target_completion_date" type="date" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="description">Description</label>
            <textarea id="description" name="description" placeholder="Optional notes about the project" />
          </div>
          <button className="btn" type="submit">
            Create Project
          </button>
        </form>
      </div>
    </>
  );
}
