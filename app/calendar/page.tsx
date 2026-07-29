import TopBar from "@/components/TopBar";
import CalendarClient from "@/components/CalendarClient";
import { getCalendarEvents, getProjects } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const [events, projects] = await Promise.all([getCalendarEvents(), getProjects()]);
  return (
    <>
      <TopBar />
      <div className="shell">
        <CalendarClient events={events} projects={projects} />
      </div>
    </>
  );
}
