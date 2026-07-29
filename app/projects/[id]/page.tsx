import { notFound } from "next/navigation";
import TopBar from "@/components/TopBar";
import ProjectInfoPanel from "@/components/ProjectInfoPanel";
import AiSummaryPanel from "@/components/AiSummaryPanel";
import UpdateLogSection from "@/components/UpdateLogSection";
import { getProject, getUpdates } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isFinite(id)) notFound();

  const project = await getProject(id);
  if (!project) notFound();
  const updates = await getUpdates(id);

  return (
    <>
      <TopBar />
      <div className="shell">
        <ProjectInfoPanel project={project} />
        <AiSummaryPanel project={project} />
        <UpdateLogSection projectId={project.id} vendor={project.vendor} updates={updates} />
      </div>
    </>
  );
}
