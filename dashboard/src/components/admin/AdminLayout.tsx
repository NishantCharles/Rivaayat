import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import Wordmark from '@/components/layout/Wordmark'
import { useAuthStore } from '@/store/auth.store'
import { authService } from '@/services/auth.service'
import { useAccess } from '@/lib/useAccess'
import DemoBanner from '@/demo/DemoBanner'

// `perm`: the permission behind the page's main read or its writes. A staff
// member without it would land on a 403 (or a list they cannot change), so the
// link is hidden for them. Admins hold every permission. Keep these in step
// with the `@RequirePermission()` on each area's endpoints.
const NAV_LINKS: { label: string; to: string; icon: string; exact?: boolean; perm?: string; adminOnly?: boolean }[] = [
  { label: 'Dashboard',      to: '/admin',                icon: '▣', exact: true },
  { label: 'Reports',        to: '/admin/reports',        icon: '◧', perm: 'reports.view' },
  { label: 'Categories',     to: '/admin/categories',     icon: '▦', perm: 'categories.manage' },
  { label: 'Products',       to: '/admin/products',       icon: '⊞', perm: 'products.manage' },
  { label: 'Collections',    to: '/admin/collections',    icon: '❖', perm: 'collections.manage' },
  { label: 'Tags',           to: '/admin/tags',           icon: '⚑', perm: 'tags.manage' },
  { label: 'Size Charts',    to: '/admin/size-charts',    icon: '⊟', perm: 'size-charts.manage' },
  { label: 'Orders',         to: '/admin/orders',         icon: '≡', perm: 'orders.view' },
  { label: 'Shipments',      to: '/admin/shipments',      icon: '⛟', perm: 'shipments.manage' },
  { label: 'Exchanges',      to: '/admin/exchanges',      icon: '⇄', perm: 'exchanges.manage' },
  { label: 'Customers',      to: '/admin/customers',      icon: '☺', perm: 'customers.view' },
  { label: 'Vouchers',       to: '/admin/vouchers',       icon: '◈', perm: 'vouchers.manage' },
  { label: 'Discounts',      to: '/admin/direct-discounts', icon: '％', perm: 'discounts.manage' },
  { label: 'Shipping Zones', to: '/admin/shipping-zones', icon: '◎', perm: 'shipping-zones.manage' },
  { label: 'Homepage',       to: '/admin/homepage',       icon: '⌂', perm: 'homepage.manage' },
  { label: 'Banners',        to: '/admin/banners',        icon: '▬', perm: 'banners.manage' },
  { label: 'Policies',       to: '/admin/policies',       icon: '§', perm: 'policies.manage' },
  { label: 'Reviews',        to: '/admin/reviews',        icon: '★', perm: 'reviews.moderate' },
  { label: 'Questions',      to: '/admin/questions',      icon: '?', perm: 'questions.moderate' },
  // Flow order: what exists -> how it is bundled -> who gets it
  // adminOnly: the API answers these to admins only (@Roles('admin')); shown to
  // staff they were empty lists with a 403 behind them.
  { label: 'Permissions',    to: '/admin/permissions',    icon: '⚿', adminOnly: true },
  { label: 'Roles',          to: '/admin/roles',          icon: '▧', adminOnly: true },
  { label: 'Staff',          to: '/admin/staff',          icon: '⊙', adminOnly: true },
  { label: 'Notifications',  to: '/admin/notifications',  icon: '✉', perm: 'notifications.manage' },
  { label: 'Settings',       to: '/admin/settings',       icon: '⚙', perm: 'settings.manage' },
  { label: 'Audit Logs',     to: '/admin/audit-logs',     icon: '◷', adminOnly: true },
]

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const location = useLocation()
  const { user, logout, refreshToken } = useAuthStore()
  const { can, revoked } = useAccess()

  // Revoke the refresh token server-side before clearing it locally — dropping
  // it from the browser alone leaves it valid for its full 7 days. Mirrors the
  // storefront Navbar. The redirect to /login is left to AdminProtectedRoute,
  // which bounces as soon as the store is cleared.
  const handleLogout = async () => {
    if (refreshToken) {
      try { await authService.logout(refreshToken) } catch { /* already invalid — clear locally anyway */ }
    }
    logout()
  }

  // Staff access was revoked while this panel was open: the API now answers
  // this person's own access check with a 403. Sign them out rather than leave
  // a full menu where every page fails.
  useEffect(() => {
    if (!revoked) return
    const { refreshToken: token, logout: clear } = useAuthStore.getState()
    if (token) authService.logout(token).catch(() => { /* already invalid — clear locally anyway */ })
    clear()
  }, [revoked])

  const links = NAV_LINKS.filter((item) =>
    (!item.adminOnly || user?.role === 'admin') && (!item.perm || can(item.perm)))

  return (
    <>
      <div
        onClick={onClose}
        style={{ display: 'none', position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 99 }}
        className="sidebar-overlay"
      />
      <style>{`
        .admin-sidebar {
          width: 240px; height: 100vh; background: var(--color-surface-dark); color: var(--color-on-dark);
          display: flex; flex-direction: column; flex-shrink: 0;
          position: sticky; top: 0;
        }
        @media (max-width: 767px) {
          .admin-sidebar {
            position: fixed !important; top: 0; bottom: 0; z-index: 100;
            left: ${open ? '0' : '-240px'} !important;
            transition: left 0.25s ease;
          }
          .sidebar-overlay { display: ${open ? 'block' : 'none'} !important; }
        }
      `}</style>
      <nav className="admin-sidebar">
        <SidebarContent location={location} user={user} links={links} logout={handleLogout} />
      </nav>
    </>
  )
}

function SidebarContent({
  location,
  user,
  links,
  logout,
}: {
  location: ReturnType<typeof useLocation>
  user: { name: string; email: string; role: string } | null
  links: typeof NAV_LINKS
  logout: () => void
}) {
  return (
    <>
      <div style={{ padding: '1.5rem 1rem' }}>
        <Wordmark size="md" color="var(--color-on-dark)" />
        <div style={{ fontSize: '0.6875rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--color-on-dark-muted)', marginTop: '0.25rem' }}>
          Admin Panel
        </div>
      </div>

      <div style={{ flex: 1, padding: '1rem 0', overflowY: 'auto' }}>
        {links.map(item => {
          const isActive = item.exact
            ? location.pathname === item.to
            : location.pathname === item.to || location.pathname.startsWith(item.to + '/')
          return (
            <Link
              key={item.to}
              to={item.to}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.625rem 1rem',
                textDecoration: 'none',
                fontSize: '0.9375rem',
                transition: 'all 0.15s',
                cursor: 'pointer',
                background: isActive ? 'rgb(250 248 244 / 0.08)' : 'transparent',
                borderLeft: isActive ? '3px solid var(--color-gold)' : '3px solid transparent',
                color: isActive ? 'var(--color-on-dark)' : 'var(--color-on-dark-muted)',
              }}
            >
              <span style={{ fontSize: '0.875rem', width: '1rem', textAlign: 'center' }}>{item.icon}</span>
              {item.label}
            </Link>
          )
        })}
      </div>

      <div style={{ padding: '1rem', borderTop: '1px solid var(--color-on-dark-line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div style={{
            width: 32, height: 32, background: 'var(--color-on-dark)', color: 'var(--color-text)',
            fontWeight: 600, borderRadius: 'var(--radius-round)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', fontSize: '0.875rem',
            flexShrink: 0,
          }}>
            {user?.name?.charAt(0).toUpperCase() ?? '?'}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-on-dark)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.name}
            </div>
            <div style={{ fontSize: '0.6875rem', color: 'var(--color-on-dark-muted)', textTransform: 'capitalize' }}>
              {user?.role}
            </div>
          </div>
        </div>
        <button
          onClick={logout}
          style={{
            width: '100%',
            marginTop: '0.5rem',
            padding: '0.5rem',
            background: 'transparent',
            border: '1px solid var(--color-on-dark-line)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--color-on-dark)',
            cursor: 'pointer',
            fontSize: '0.6875rem',
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
          }}
        >
          Sign out
        </button>
      </div>
    </>
  )
}

function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const { user } = useAuthStore()
  return (
    <header style={{
      height: 56,
      background: 'var(--color-surface)',
      borderBottom: '1px solid var(--color-border)',
      display: 'flex',
      alignItems: 'center',
      paddingInline: '1.5rem',
      justifyContent: 'space-between',
      boxShadow: 'var(--shadow-sm)',
      flexShrink: 0,
    }}>
      <button
        onClick={onMenuClick}
        style={{
          display: 'none',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          fontSize: '1.25rem',
          color: 'var(--color-text)',
          padding: '0.25rem',
        }}
        className="hamburger-btn"
        aria-label="Toggle sidebar"
      >
        ☰
      </button>
      <style>{`
        @media (max-width: 767px) {
          .hamburger-btn { display: block !important; }
        }
      `}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginLeft: 'auto' }}>
        <span style={{ fontWeight: 600, fontSize: '0.9375rem', color: 'var(--color-text)' }}>
          {user?.name}
        </span>
        <span style={{
          background: 'var(--color-surface-raised)',
          color: 'var(--color-text)',
          fontSize: '0.6875rem',
          fontWeight: 600,
          padding: '0.2rem 0.5rem',
          borderRadius: 'var(--radius-full)',
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
        }}>
          {user?.role}
        </span>
      </div>
    </header>
  )
}

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100vh', overflow: 'hidden' }}>
        <DemoBanner />
        <TopBar onMenuClick={() => setSidebarOpen(prev => !prev)} />
        <main style={{
          flex: 1,
          padding: '1.5rem',
          background: 'var(--color-background)',
          overflowY: 'auto',
        }}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
