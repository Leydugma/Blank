"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Plus } from "lucide-react";

const TABS = [
  { href: "/", label: "Projects", match: (p: string) => p === "/" || p.startsWith("/projects") },
  { href: "/vendors", label: "Vendors", match: (p: string) => p.startsWith("/vendors") },
  { href: "/map", label: "Map", match: (p: string) => p.startsWith("/map") },
  { href: "/calendar", label: "Calendar", match: (p: string) => p.startsWith("/calendar") },
];

export default function TopBar() {
  const pathname = usePathname();

  return (
    <div className="topbar">
      <div className="topbar-inner">
        <Link href="/" className="topbar-brand">
          <Building2 size={20} strokeWidth={1.75} />
          <span className="fx">Horizon Properties</span>
        </Link>
        <Link href="/projects/new" className="btn" style={{ background: "var(--topbar-chip)", border: "1px solid var(--topbar-border)" }}>
          <Plus size={15} /> New project
        </Link>
      </div>
      <div className="topbar-tabs">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`topbar-tab ${tab.match(pathname) ? "active" : ""}`}
          >
            {tab.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
