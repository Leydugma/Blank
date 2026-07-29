"use client";

import { useState } from "react";
import { Sparkles, RefreshCw, Loader2 } from "lucide-react";
import type { Project } from "@/lib/types";
import { formatDate } from "@/lib/dates";
import { generateAiSummaryAction } from "@/app/actions";

export default function AiSummaryPanel({ project }: { project: Project }) {
  const [summary, setSummary] = useState(project.ai_summary);
  const [summaryAt, setSummaryAt] = useState(project.ai_summary_at);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const generate = async () => {
    setLoading(true);
    setError("");
    const result = await generateAiSummaryAction(project.id);
    setLoading(false);
    if (result.ok) {
      setSummary(result.summary);
      setSummaryAt(new Date().toISOString().slice(0, 10));
    } else {
      setError(result.error);
    }
  };

  return (
    <div className="ai-panel">
      <div className="ai-panel-head">
        <div className="ai-panel-title">
          <Sparkles size={15} /> AI summary
        </div>
        <button className="ai-generate-btn" onClick={generate} disabled={loading}>
          {loading ? <Loader2 size={12} className="spin" /> : <RefreshCw size={12} />}
          {summary ? "Regenerate" : "Generate"}
        </button>
      </div>
      {error && <div style={{ color: "var(--rust)", fontSize: 12.5, marginBottom: 6 }}>{error}</div>}
      {summary ? (
        <>
          <div className="ai-summary-text">{summary}</div>
          <div className="ai-summary-meta">Generated {formatDate(summaryAt)} from the update log below</div>
        </>
      ) : !loading ? (
        <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>
          No summary yet — generate one from the update log below.
        </div>
      ) : (
        <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>
          Reading the update log and writing a summary…
        </div>
      )}
    </div>
  );
}
