import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AnnouncementBar } from './AnnouncementBar';
import { Header } from './Header';
import { Footer } from './Footer';
import { CartDrawer } from './CartDrawer';
import { WhatsAppButton } from './WhatsAppButton';
import { DashboardLink } from './DashboardLink';
import { useAuth } from '@/store/auth';

export function Layout() {
  const { pathname, hash, key } = useLocation();
  const overHero = pathname === '/';

  /* A new page starts at the top — unless the link names a section
     (/atelier#measure). The browser only jumps to a hash on a full page load,
     so in-app links scroll there themselves. `key` makes a second click on the
     same anchor scroll again; it is not used for the top reset, or a filter
     written into the URL would jump the page. */
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname]);

  /* `signedOut` only steers RequireAuth's redirect at the moment of signing
     out (home, not the sign-in form). Once the page is outside the account
     area it has done that, and left set it would bounce every later visit to
     /account home instead of to sign-in. Reset here, after the route has
     changed, never before — the guard must still see it on the way out. */
  const signedOut = useAuth((s) => s.signedOut);
  const settleSignOut = useAuth((s) => s.settleSignOut);
  const inAccount = pathname === '/account' || pathname.startsWith('/account/');
  useEffect(() => { if (signedOut && !inAccount) settleSignOut(); }, [signedOut, inAccount, settleSignOut]);
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [pathname, hash, key]);

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      {!overHero && <AnnouncementBar />}
      <Header overHero={overHero} />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <WhatsAppButton />
      <DashboardLink />
    </>
  );
}
