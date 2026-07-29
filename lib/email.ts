import type { Project } from "./types";
import { todayISO, formatDate } from "./dates";

export async function sendFollowUpReminder(
  toEmail: string,
  dueProjects: Project[]
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured.");

  const from = process.env.REMINDER_FROM_EMAIL || "Site Register <onboarding@resend.dev>";
  const lines = dueProjects.map(
    (p) =>
      `- ${p.name}${p.address ? ` (${p.address})` : ""} — sitting with ${
        p.vendor || "n/a"
      }${p.next_step ? `; next step: ${p.next_step}` : ""}`
  );

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject: `Follow-ups due today — ${formatDate(todayISO())}`,
      text: `The following projects have a follow-up due today:\n\n${lines.join("\n")}`,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend API error (${response.status}): ${body}`);
  }
}
