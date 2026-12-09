/* Public demo only: a small tab on the right edge linking to the admin dashboard's design, which
   runs on sample data. Shown when the build sets VITE_DASHBOARD_URL (the
   root build script does); a normal storefront build leaves it out. */
export function DashboardLink() {
  const href = import.meta.env.VITE_DASHBOARD_URL;
  if (!href) return null;
  return (
    <a className="demo-edge-tab" href={href} aria-label="Admin panel: see its design on sample data">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="9" rx="1" />
        <rect x="14" y="3" width="7" height="5" rx="1" />
        <rect x="14" y="12" width="7" height="9" rx="1" />
        <rect x="3" y="16" width="7" height="5" rx="1" />
      </svg>
      <span>Admin panel</span>
    </a>
  );
}
