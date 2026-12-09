import { useEffect } from 'react';
import { useQuery } from './useQuery';
import { HOME_SECTIONS, homeLayout, instant } from '@/api/catalogue';
import type { HomeSection } from '@/api/catalogue';

/* The admin's Homepage Layout (FR-13.4), shared by the homepage and the menus.

   One query key for both, so the header, footer and homepage make one request
   between them, and live refresh (lib/contentSync.ts) moves them together the
   moment the admin saves. */

/* The last layout this browser saw, so a failed read can still honour hidden
   sections. A convenience only: storage may be blocked (private mode), and
   then the designed order is the fallback. */
const LAYOUT_KEY = 'rivaayat-home-layout';

function rememberLayout(order: readonly HomeSection[]) {
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(order)); } catch { /* storage blocked */ }
}

export function rememberedLayout(): HomeSection[] | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? 'null');
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((k): k is HomeSection => (HOME_SECTIONS as readonly string[]).includes(k));
  } catch {
    return null;
  }
}

/** The visible sections in order; `data` is undefined until the first read lands. */
export function useHomeLayout() {
  const layout = useQuery('home:layout', homeLayout, { initial: instant?.homeLayout() });
  useEffect(() => { if (layout.data) rememberLayout(layout.data); }, [layout.data]);
  return layout;
}

/* Menu links that are the full page behind a homepage section. Hiding the
   section in Homepage Layout hides the link too — the admin hiding "New
   arrivals" means the shop is not showing that off right now, and a header
   link to it said otherwise. The pages themselves stay reachable by URL. */
const NAV_SECTION: Record<string, HomeSection> = {
  '/shop/new': 'newArrivals',
  '/journal': 'journal',
};

/** Whether a menu link should show. Fails open: until the layout is known
    (or when it cannot be read and none was remembered) every link shows,
    so a slow or failed read can never empty the menus. */
export function useNavVisible(): (to: string) => boolean {
  const layout = useHomeLayout();
  const order = layout.data ?? rememberedLayout();
  return (to) => {
    const section = NAV_SECTION[to];
    return !section || !order || order.includes(section);
  };
}
