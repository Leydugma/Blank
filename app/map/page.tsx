import { Suspense } from "react";
import TopBar from "@/components/TopBar";
import MapClient from "@/components/MapClient";
import { getProjects } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const projects = await getProjects();
  return (
    <>
      <TopBar />
      <div className="shell">
        <Suspense fallback={null}>
          <MapClient initialProjects={projects} />
        </Suspense>
      </div>
    </>
  );
}
