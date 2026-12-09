import type { ReactNode } from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/store/auth';
import { API_ENABLED } from '@/lib/config';

/** Account pages need a signed-in customer; anyone else is sent to sign in and brought back. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const user = useAuth((s) => s.user);
  const signedOut = useAuth((s) => s.signedOut);
  const { pathname, search } = useLocation();
  if (!API_ENABLED) return <PreviewNotice />;
  /* Someone who pressed Sign out is taken home, not asked to sign in again.
     A session that ran out goes to sign-in and comes back here afterwards. */
  if (!user) return <Navigate to={signedOut ? '/' : `/account/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  return <>{children}</>;
}

/* The GitHub Pages build runs on the designed catalogue with no API behind it
   (lib/config.ts). Accounts cannot work there, and saying so is better than a
   form that fails on submit. */
export function PreviewNotice() {
  return (
    <section className="container section-xl" style={{ textAlign: 'center' }}>
      <p className="eyebrow">Preview</p>
      <h1 className="t-display" style={{ margin: '1rem 0' }}>Accounts open with the live store.</h1>
      <p className="t-lead measure" style={{ margin: '0 auto 2rem' }}>
        This is a preview of the storefront. Signing in, saved addresses and saved measurements work on the
        live site; everything else here can be browsed as normal.
      </p>
      <Link to="/shop/all" className="btn btn-primary">Browse the collection</Link>
    </section>
  );
}
