import type { ProjectStatus } from "@/lib/types";

function slug(status: string): string {
  return status.toLowerCase().replace(/\s+/g, "-");
}

export default function StatusChip({ status }: { status: ProjectStatus | string }) {
  return <span className={`chip chip-${slug(status)}`}>{status}</span>;
}
