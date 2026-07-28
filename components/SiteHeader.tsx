import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" style={{ color: "inherit" }}>
          <div className="site-title">
            Site Register <small>Development Tracker</small>
          </div>
        </Link>
        <Link href="/projects/new" className="new-project-link">
          + New Project
        </Link>
      </div>
    </header>
  );
}
