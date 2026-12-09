import { createBrowserRouter } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { HomePage } from '@/pages/HomePage';
import { CollectionPage } from '@/pages/CollectionPage';
import { ProductPage } from '@/pages/ProductPage';
import { AtelierPage } from '@/pages/AtelierPage';
import { JournalPage } from '@/pages/JournalPage';
import { JournalEntryPage } from '@/pages/JournalEntryPage';
import { WishlistPage } from '@/pages/WishlistPage';
import { CustomOrdersPage } from '@/pages/CustomOrdersPage';
import { CustomFitPage } from '@/pages/CustomFitPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PlaceholderPage, PLANNED_PATHS } from '@/pages/PlaceholderPage';
import { CuratedCollectionPage } from '@/pages/CuratedCollectionPage';
import { SizeGuidePage } from '@/pages/SizeGuidePage';
import { RequireAuth } from '@/components/account/RequireAuth';
import { LoginPage } from '@/pages/account/LoginPage';
import { RegisterPage } from '@/pages/account/RegisterPage';
import { ForgotPasswordPage } from '@/pages/account/ForgotPasswordPage';
import { AccountLayout } from '@/pages/account/AccountLayout';
import { ProfilePage } from '@/pages/account/ProfilePage';
import { AddressesPage } from '@/pages/account/AddressesPage';
import { MeasurementsPage } from '@/pages/account/MeasurementsPage';
import { OrdersPage } from '@/pages/account/OrdersPage';
import { OrderDetailPage } from '@/pages/account/OrderDetailPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { OrderConfirmationPage } from '@/pages/OrderConfirmationPage';
import { TrackOrderPage } from '@/pages/TrackOrderPage';

/* React Router needs the deploy sub-path too, or every in-app link resolves
   against the domain root. Vite's BASE_URL carries a trailing slash and the
   router wants it without one. */
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shop/:slug', element: <CollectionPage /> },
      { path: 'product/:slug', element: <ProductPage /> },
      { path: 'atelier', element: <AtelierPage /> },
      { path: 'journal', element: <JournalPage /> },
      { path: 'journal/:slug', element: <JournalEntryPage /> },
      { path: 'wishlist', element: <WishlistPage /> },
      { path: 'custom', element: <CustomOrdersPage /> },
      { path: 'custom/:slug', element: <CustomFitPage /> },
      { path: 'collections/:slug', element: <CuratedCollectionPage /> },
      { path: 'size-guide', element: <SizeGuidePage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: 'checkout/confirmed', element: <OrderConfirmationPage /> },
      { path: 'orders/track', element: <TrackOrderPage /> },
      { path: 'account/login', element: <LoginPage /> },
      { path: 'account/register', element: <RegisterPage /> },
      { path: 'account/forgot', element: <ForgotPasswordPage /> },
      {
        path: 'account',
        element: <RequireAuth><AccountLayout /></RequireAuth>,
        children: [
          { index: true, element: <ProfilePage /> },
          { path: 'addresses', element: <AddressesPage /> },
          { path: 'measurements', element: <MeasurementsPage /> },
          { path: 'orders', element: <OrdersPage /> },
          { path: 'orders/:id', element: <OrderDetailPage /> },
        ],
      },
      /* Settled information architecture, unwritten content. Listed
         explicitly so a genuine typo still reaches the 404. */
      ...PLANNED_PATHS.map((path) => ({ path: path.slice(1), element: <PlaceholderPage /> })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
], { basename });
