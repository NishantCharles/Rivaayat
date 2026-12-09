import { createBrowserRouter, createHashRouter, Navigate, Outlet } from 'react-router-dom'
import { DEMO } from '@/demo/flag'
import { lazy, Suspense, type ReactElement } from 'react'
import ScrollToTop from '@/components/layout/ScrollToTop'
import AdminProtectedRoute from './AdminProtectedRoute'
import GuestRoute from './GuestRoute'
import Spinner from '@/components/ui/Spinner'

// This app is the admin panel only. The customer storefront is a separate
// project (Frontend/Rivaayat-Frontend), so there are no shop or account routes.

const NotFoundPage       = lazy(() => import('@/pages/NotFoundPage'))

// ── Auth pages (admin/staff sign-in) ─────────────────────────
const LoginPage          = lazy(() => import('@/pages/auth/LoginPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'))
const ResetPasswordPage  = lazy(() => import('@/pages/auth/ResetPasswordPage'))

// ── Admin pages ───────────────────────────────────────────────
const AdminLayout            = lazy(() => import('@/components/admin/AdminLayout'))
const AdminDashboardPage     = lazy(() => import('@/pages/admin/DashboardPage'))
const AdminProductsPage      = lazy(() => import('@/pages/admin/products/AdminProductsPage'))
const AdminProductFormPage   = lazy(() => import('@/pages/admin/products/AdminProductFormPage'))
const AdminOrdersPage        = lazy(() => import('@/pages/admin/orders/AdminOrdersPage'))
const AdminOrderDetailPage   = lazy(() => import('@/pages/admin/orders/AdminOrderDetailPage'))
const AdminCategoriesPage    = lazy(() => import('@/pages/admin/categories/AdminCategoriesPage'))
const AdminBannersPage       = lazy(() => import('@/pages/admin/banners/AdminBannersPage'))
const AdminVouchersPage      = lazy(() => import('@/pages/admin/vouchers/AdminVouchersPage'))
const AdminDirectDiscountsPage = lazy(() => import('@/pages/admin/direct-discounts/AdminDirectDiscountsPage'))
const AdminCustomersPage     = lazy(() => import('@/pages/admin/customers/AdminCustomersPage'))
const AdminReportsPage       = lazy(() => import('@/pages/admin/reports/AdminReportsPage'))
const AdminQuestionsPage     = lazy(() => import('@/pages/admin/questions/AdminQuestionsPage'))
const AdminPoliciesPage      = lazy(() => import('@/pages/admin/policies/AdminPoliciesPage'))
const AdminHomepagePage      = lazy(() => import('@/pages/admin/homepage/AdminHomepagePage'))
const AdminTagsPage          = lazy(() => import('@/pages/admin/tags/AdminTagsPage'))
const AdminSizeChartsPage    = lazy(() => import('@/pages/admin/size-charts/AdminSizeChartsPage'))
const AdminExchangesPage     = lazy(() => import('@/pages/admin/exchanges/AdminExchangesPage'))
const AdminNotificationsPage = lazy(() => import('@/pages/admin/notifications/AdminNotificationsPage'))
const AdminShipmentsPage     = lazy(() => import('@/pages/admin/shipments/AdminShipmentsPage'))
const AdminReviewsPage       = lazy(() => import('@/pages/admin/reviews/AdminReviewsPage'))
const AdminPermissionsPage   = lazy(() => import('@/pages/admin/permissions/AdminPermissionsPage'))
const AdminRolesPage         = lazy(() => import('@/pages/admin/roles/AdminRolesPage'))
const AdminStaffPage         = lazy(() => import('@/pages/admin/staff/AdminStaffPage'))
const AdminShippingZonesPage = lazy(() => import('@/pages/admin/shipping-zones/AdminShippingZonesPage'))
const AdminAuditLogsPage     = lazy(() => import('@/pages/admin/audit-logs/AdminAuditLogsPage'))
const AdminSettingsPage      = lazy(() => import('@/pages/admin/settings/AdminSettingsPage'))
const AdminCollectionsPage   = lazy(() => import('@/pages/admin/collections/AdminCollectionsPage'))

const PageLoader = () => (
  <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <Spinner size="lg" />
  </div>
)

const wrap = (el: ReactElement) => <Suspense fallback={<PageLoader />}>{el}</Suspense>

const RootLayout = () => (
  <>
    <ScrollToTop />
    <Outlet />
  </>
)

// Hash routes in the demo, so a static host (GitHub Pages) serves every page.
export const router = (DEMO ? createHashRouter : createBrowserRouter)([
  {
    element: <RootLayout />,
    children: [

  // The panel lives under /admin; the bare origin just forwards there
  { path: '/', element: <Navigate to="/admin" replace /> },

  // ── Auth — standalone (redirects to the panel if already logged in) ─
  {
    element: <GuestRoute />,
    children: [
      { path: '/login',           element: wrap(<LoginPage />) },
      { path: '/forgot-password', element: wrap(<ForgotPasswordPage />) },
      { path: '/reset-password',  element: wrap(<ResetPasswordPage />) },
    ],
  },

  // ── Admin panel ──────────────────────────────────────────────
  {
    element: <AdminProtectedRoute />,
    children: [
      {
        element: wrap(<AdminLayout />),
        children: [
          { path: '/admin',                     element: wrap(<AdminDashboardPage />) },
          { path: '/admin/reports',             element: wrap(<AdminReportsPage />) },
          { path: '/admin/products',            element: wrap(<AdminProductsPage />) },
          { path: '/admin/products/new',        element: wrap(<AdminProductFormPage />) },
          { path: '/admin/products/:id/edit',   element: wrap(<AdminProductFormPage />) },
          { path: '/admin/orders',              element: wrap(<AdminOrdersPage />) },
          { path: '/admin/customers',           element: wrap(<AdminCustomersPage />) },
          { path: '/admin/orders/:id',          element: wrap(<AdminOrderDetailPage />) },
          { path: '/admin/categories',          element: wrap(<AdminCategoriesPage />) },
          { path: '/admin/banners',             element: wrap(<AdminBannersPage />) },
          { path: '/admin/vouchers',            element: wrap(<AdminVouchersPage />) },
          { path: '/admin/direct-discounts',   element: wrap(<AdminDirectDiscountsPage />) },
          { path: '/admin/reviews',             element: wrap(<AdminReviewsPage />) },
          { path: '/admin/questions',           element: wrap(<AdminQuestionsPage />) },
          { path: '/admin/policies',            element: wrap(<AdminPoliciesPage />) },
          { path: '/admin/homepage',            element: wrap(<AdminHomepagePage />) },
          { path: '/admin/collections',         element: wrap(<AdminCollectionsPage />) },
          { path: '/admin/tags',                element: wrap(<AdminTagsPage />) },
          { path: '/admin/size-charts',         element: wrap(<AdminSizeChartsPage />) },
          { path: '/admin/exchanges',           element: wrap(<AdminExchangesPage />) },
          { path: '/admin/notifications',       element: wrap(<AdminNotificationsPage />) },
          { path: '/admin/shipments',           element: wrap(<AdminShipmentsPage />) },
          { path: '/admin/permissions',         element: wrap(<AdminPermissionsPage />) },
          { path: '/admin/roles',               element: wrap(<AdminRolesPage />) },
          { path: '/admin/staff',               element: wrap(<AdminStaffPage />) },
          { path: '/admin/shipping-zones',      element: wrap(<AdminShippingZonesPage />) },
          { path: '/admin/settings',            element: wrap(<AdminSettingsPage />) },
          { path: '/admin/audit-logs',          element: wrap(<AdminAuditLogsPage />) },
        ],
      },
    ],
  },

  { path: '*', element: wrap(<NotFoundPage />) },
    ],
  },
])
