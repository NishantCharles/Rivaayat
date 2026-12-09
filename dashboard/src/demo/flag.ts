/* The public demo: VITE_DEMO=true at build time. Every API call is answered in
   the browser from sample data (./adapter), the panel opens signed in as a demo
   admin, and routes use the URL hash so a static host serves every page. */
export const DEMO = import.meta.env.VITE_DEMO === 'true'
