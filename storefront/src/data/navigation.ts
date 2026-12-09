import type { CategoryInfo } from '@/api/catalogue';

/* The nav carries "New Arrivals", the garment categories, and the services.
   "New Arrivals" is a view over the newest pieces and "Custom Orders" is the
   made-to-measure service, so neither is a category. Keeping that distinction
   here stops a non-category leaking into filters and breadcrumbs.

   The categories themselves are whatever the shop has: the admin's top-level
   categories in their display order on the live store, the designed four in
   preview mode (api/catalogue.ts#listCategories). */
export interface NavEntry {
  to: string;
  label: string;
  /** true when this resolves to a category rather than a view or a page */
  isCategory: boolean;
}

/* The centred wordmark and the right-hand group leave room for New Arrivals
   plus four categories on one row at 1400px. Anything beyond that is reached
   from the mobile drawer, the footer and the collection page's filter list —
   a fifth entry would wrap the header instead. */
export const MAX_HEADER_CATEGORIES = 4;

export const NEW_ARRIVALS: NavEntry = { to: '/shop/new', label: 'New Arrivals', isCategory: false };

/* Custom Orders sits in the secondary group: it is a service rather than a
   garment, which is also where it belongs. */
export const secondaryNav: NavEntry[] = [
  { to: '/custom', label: 'Custom Orders', isCategory: false },
  { to: '/atelier', label: 'The Atelier', isCategory: false },
  { to: '/journal', label: 'Journal', isCategory: false },
];

/* A category named like one of the fixed entries ("Custom Orders") would put
   the same words twice in one menu, leading to two different pages. The fixed
   entry wins in the menus; the category stays reachable from the collection
   page's filter list. */
const FIXED_LABELS = new Set([NEW_ARRIVALS, ...secondaryNav].map((n) => n.label.toLowerCase()));

export const menuCategories = (categories: CategoryInfo[]) =>
  categories.filter((c) => !FIXED_LABELS.has(c.name.trim().toLowerCase()));

export const categoryNav = (categories: CategoryInfo[]): NavEntry[] =>
  menuCategories(categories).map((c) => ({ to: `/shop/${c.slug}`, label: c.name, isCategory: true }));
