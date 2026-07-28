import type { Approval } from "@/lib/types";
import { APPROVAL_STATUSES } from "@/lib/types";
import { formatDate, todayISO } from "@/lib/dates";
import {
  createApprovalAction,
  deleteApprovalAction,
  updateApprovalStatusAction,
} from "@/app/actions";
import StatusSelectForm from "./StatusSelectForm";

export default function ApprovalsTable({
  projectId,
  approvals,
}: {
  projectId: number;
  approvals: Approval[];
}) {
  const today = todayISO();

  return (
    <div>
      {approvals.length === 0 ? (
        <p className="empty-state">No approvals tracked yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="register">
            <thead>
              <tr>
                <th>Approval</th>
                <th>Authority</th>
                <th>Due</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {approvals.map((a) => {
                const overdue =
                  a.due_date &&
                  a.due_date < today &&
                  a.status !== "approved" &&
                  a.status !== "rejected";
                return (
                  <tr key={a.id}>
                    <td>
                      {a.name}
                      {a.notes && <div className="muted">{a.notes}</div>}
                    </td>
                    <td className="muted">{a.authority || "—"}</td>
                    <td className={`date-cell ${overdue ? "flag" : ""}`}>
                      {formatDate(a.due_date)}
                      {overdue ? " ⚠" : ""}
                    </td>
                    <td>
                      <StatusSelectForm
                        action={updateApprovalStatusAction}
                        hidden={{ approval_id: a.id, project_id: projectId }}
                        options={APPROVAL_STATUSES}
                        current={a.status}
                      />
                    </td>
                    <td>
                      <form action={deleteApprovalAction} className="inline-form">
                        <input type="hidden" name="approval_id" value={a.id} />
                        <input type="hidden" name="project_id" value={projectId} />
                        <button className="btn btn-ghost btn-small" type="submit">
                          Remove
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <form action={createApprovalAction} className="add-row-form form-grid">
        <input type="hidden" name="project_id" value={projectId} />
        <div className="form-row">
          <div className="field">
            <label htmlFor="approval-name">Approval / permit</label>
            <input id="approval-name" name="name" required placeholder="e.g. Zoning Variance" />
          </div>
          <div className="field">
            <label htmlFor="approval-authority">Authority</label>
            <input
              id="approval-authority"
              name="authority"
              placeholder="e.g. City Planning Dept."
            />
          </div>
          <div className="field">
            <label htmlFor="approval-due">Due date</label>
            <input id="approval-due" name="due_date" type="date" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="approval-notes">Notes</label>
          <input id="approval-notes" name="notes" placeholder="Optional" />
        </div>
        <button className="btn" type="submit">
          Add Approval
        </button>
      </form>
    </div>
  );
}
