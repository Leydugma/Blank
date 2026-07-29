import Anthropic from "@anthropic-ai/sdk";
import type { Project, ProjectUpdate } from "./types";
import { formatDate } from "./dates";

const client = new Anthropic();

export async function generateSummary(
  project: Project,
  updates: ProjectUpdate[]
): Promise<string> {
  const log = updates
    .map((u) => {
      const parts = [`${formatDate(u.date)} (${u.author || "Project Manager"}): ${u.text}`];
      if (u.next_step) {
        parts.push(`Next step: ${u.next_step}${u.timeline ? ` (${u.timeline})` : ""}`);
      }
      if (u.follow_up) parts.push(`Follow up: ${formatDate(u.follow_up)}`);
      if (u.vendor) parts.push(`With: ${u.vendor}`);
      return `- ${parts.join(" | ")}`;
    })
    .join("\n");

  const prompt = `You're helping a real estate developer's team prep a quick status brief on one of their projects.

Project: ${project.name}
Address: ${project.address || "n/a"}
Current status: ${project.status}

Update log, newest first:
${log || "(no updates logged yet)"}

Write a plain-text status summary in 3-5 sentences: where things currently stand, what happened most recently, what's blocking or pending, and what the immediate next step is. No markdown, no headers, no bullet points, just prose.`;

  const response = await client.messages.create({
    model: "claude-opus-5",
    max_tokens: 1024,
    output_config: { effort: "medium" },
    messages: [{ role: "user", content: prompt }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Summary generation was declined.");
  }

  const parts: string[] = [];
  for (const block of response.content) {
    if (block.type === "text") parts.push(block.text);
  }
  const text = parts.join("\n").trim();
  if (!text) throw new Error("Empty response from model.");
  return text;
}
