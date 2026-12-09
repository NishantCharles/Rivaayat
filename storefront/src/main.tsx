import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from './router/routes';
/* Session side effects: cross-tab token sync, wishlist merge on sign-in,
   clearing account data on sign-out. */
import './lib/session';
/* Live refresh of what is on screen after an admin saves a change (API mode only). */
import './lib/contentSync';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
