import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/store/auth';
import { useQuery } from '@/lib/useQuery';
import { getMe, logout } from '@/api/account';

const NAV: [string, string, boolean][] = [
  ['/account', 'Profile', true],
  ['/account/orders', 'Orders', false],
  ['/account/addresses', 'Addresses', false],
  ['/account/measurements', 'Measurements', false],
  ['/wishlist', 'Wishlist', false],
];

export function AccountLayout() {
  const user = useAuth((s) => s.user)!;
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  /* Re-reads the profile on arrival. It keeps the name current if it was
     changed on another device, and a deactivated account fails here and is
     signed out (api/client.ts) instead of browsing on a dead session. */
  useQuery('me:profile', getMe, { ttl: 5 * 60_000 });

  /* logout() marks the session as deliberately ended, so RequireAuth sends
     this page home rather than to the sign-in form. Navigating first instead
     loses a race: the router commits its navigation in a transition, after the
     store update has already re-rendered the guard. */
  const signOut = async () => {
    setLeaving(true);
    await logout();
    navigate('/', { replace: true });
  };

  const first = user.name.trim().split(/\s+/)[0];

  return (
    <section className="container section-lg">
      <header className="account-head">
        <p className="eyebrow">Your account</p>
        <h1 className="t-display">Namaste, {first}</h1>
        <p className="t-sm" style={{ color: 'var(--color-ink-muted)' }}>{user.email}</p>
      </header>

      <div className="account-layout">
        <nav className="account-nav" aria-label="Account">
          <ul>
            {NAV.map(([to, label, end]) => (
              <li key={to}><NavLink to={to} end={end}>{label}</NavLink></li>
            ))}
            <li><button type="button" onClick={signOut} disabled={leaving}>{leaving ? 'Signing out…' : 'Sign out'}</button></li>
          </ul>
        </nav>
        <div className="account-main"><Outlet /></div>
      </div>
    </section>
  );
}
