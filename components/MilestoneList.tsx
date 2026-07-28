import type { Milestone } from "@/lib/types";
import { MILESTONE_STATUSES } from "@/lib/types";
import { formatDate } from "@/lib/dates";
import {
  createMilestoneAction,
  deleteMilestoneAction,
  updateMilestoneStatusAction,
} from "@/app/actions";
import StatusSelectForm from "./StatusSelectForm";

export default function MilestoneList({
  projectId,
  milestones,
}: {
  projectId: number;
  milestones: Milestone[];
}) {
  return (
    <div>
      {milestones.length > 0 && (
        <div className="table-wrap">
          <table className="register">
            <thead>
              <tr>
                <th>Milestone</th>
                <th>Phase</th>
                <th>Start</th>
                <th>End</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {milestones.map((m) => (
                <tr key={m.id}>
                  <td>{m.title}</td>
                  <td className="muted">{m.phase || "—"}</td>
                  <td className="date-cell">{formatDate(m.start_date)}</td>
                  <td className="date-cell">{formatDate(m.end_date)}</td>
                  <td>
                    <StatusSelectForm
                      action={updateMilestoneStatusAction}
                      hidden={{ milestone_id: m.id, project_id: projectId }}
                      options={MILESTONE_STATUSES}
                      current={m.status}
                    />
                  </td>
                  <td>
                    <form action={deleteMilestoneAction} className="inline-form">
                      <input type="hidden" name="milestone_id" value={m.id} />
                      <input type="hidden" name="project_id" value={projectId} />
                      <button className="btn btn-ghost btn-small" type="submit">
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form action={createMilestoneAction} className="add-row-form form-grid">
        <input type="hidden" name="project_id" value={projectId} />
        <div className="form-row">
          <div className="field">
            <label htmlFor="milestone-title">Milestone</label>
            <input id="milestone-title" name="title" required placeholder="e.g. Foundation Pour" />
          </div>
          <div className="field">
            <label htmlFor="milestone-phase">Phase</label>
            <input id="milestone-phase" name="phase" placeholder="e.g. Site Work" />
          </div>
          <div className="field">
            <label htmlFor="milestone-start">Start</label>
            <input id="milestone-start" name="start_date" type="date" required />
          </div>
          <div className="field">
            <label htmlFor="milestone-end">End</label>
            <input id="milestone-end" name="end_date" type="date" required />
          </div>
        </div>
        <button className="btn" type="submit">
          Add Milestone
        </button>
      </form>
    </div>
  );
}
