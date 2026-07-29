import TopBar from "@/components/TopBar";
import VendorsClient from "@/components/VendorsClient";
import { getProjects, getVendors } from "@/lib/queries";

export const dynamic = "force-dynamic";

function vendorKey(name: string): string {
  return name.trim().toLowerCase();
}

export default async function VendorsPage() {
  const [projects, vendors] = await Promise.all([getProjects(), getVendors()]);

  const groups = new Map<
    string,
    { displayName: string; projects: typeof projects }
  >();

  for (const p of projects) {
    if (!p.vendor) continue;
    const key = vendorKey(p.vendor);
    if (!groups.has(key)) groups.set(key, { displayName: p.vendor, projects: [] });
    groups.get(key)!.projects.push(p);
  }
  for (const v of vendors) {
    const key = vendorKey(v.name);
    if (!groups.has(key)) groups.set(key, { displayName: v.name, projects: [] });
  }

  const rows = Array.from(groups.entries())
    .map(([key, g]) => ({
      key,
      name: g.displayName,
      projects: g.projects.sort((a, b) =>
        (a.next_follow_up || "9999-99-99").localeCompare(b.next_follow_up || "9999-99-99")
      ),
      contact: vendors.find((v) => vendorKey(v.name) === key) || null,
    }))
    .sort((a, b) => b.projects.length - a.projects.length || a.name.localeCompare(b.name));

  return (
    <>
      <TopBar />
      <div className="shell">
        <VendorsClient rows={rows} />
      </div>
    </>
  );
}
