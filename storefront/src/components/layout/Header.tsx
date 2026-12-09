import { useEffect, useRef, useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Wordmark } from './Wordmark';
import { IconSearch, IconUser, IconBag, IconMenu, IconClose, IconHeart } from '@/components/primitives/Icon';
import { useCart, cartCount } from '@/store/cart';
import { useScrolled } from '@/lib/useScrolled';
import { useBodyLock } from '@/lib/useBodyLock';
import { CategoryImage } from '@/components/primitives/CategoryImage';
import { Price } from '@/components/primitives/Price';
import { ProductImage } from '@/components/product/ProductImage';
import { shotsFor } from '@/data/productImages';
import type { Product } from '@/data/types';
import { useQuery } from '@/lib/useQuery';
import { SIZES } from '@/lib/image';
import { NEW_ARRIVALS, MAX_HEADER_CATEGORIES, categoryNav, menuCategories, secondaryNav as NAV_RIGHT } from '@/data/navigation';
import { useCategories } from '@/lib/useCategories';
import { useNavVisible } from '@/lib/homeLayout';
import { listProducts, instant, type CategoryInfo } from '@/api/catalogue';
import { cx } from '@/lib/utils';
import { useAuth } from '@/store/auth';
import { API_ENABLED } from '@/lib/config';
import { SearchOverlay } from './SearchOverlay';

export function Header({ overHero = false }: { overHero?: boolean }) {
  const scrolled = useScrolled(60);
  const [menuOpen, setMenuOpen] = useState(false);
  /* The category whose panel is open, or null. Each category item opens its
     own panel; the other nav entries close it. */
  const [megaSlug, setMegaSlug] = useState<string | null>(null);
  const megaOpen = megaSlug !== null;
  const closeMega = () => setMegaSlug(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const user = useAuth((s) => s.user);
  const lines = useCart((s) => s.lines);
  const wishlist = useCart((s) => s.wishlist);
  const setOpen = useCart((s) => s.setOpen);
  const count = cartCount(lines);
  const { top, all } = useCategories();
  const headerCats = menuCategories(top).slice(0, MAX_HEADER_CATEGORIES);
  const navVisible = useNavVisible();
  const NAV = [NEW_ARRIVALS, ...categoryNav(headerCats)].filter((n) => navVisible(n.to));
  const NAV_RIGHT_SHOWN = NAV_RIGHT.filter((n) => navVisible(n.to));
  const transparent = overHero && !scrolled && !megaOpen;
  useBodyLock(menuOpen);

  return (
    <>
      <header className={cx('header', overHero && !scrolled && 'header--over')}
              data-transparent={transparent}
              style={overHero ? { position: 'fixed', top: 0, left: 0, right: 0 } : undefined}
              onMouseLeave={closeMega}>
        <div className="container" style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: '1rem', minHeight: '4.75rem' }}>
          {/* left nav */}
          <nav aria-label="Collections" className="cluster" style={{ gap: '1.35rem', flexWrap: 'nowrap' }}>
            <button className="icon-btn hide-nav" onClick={() => setMenuOpen(true)} aria-label="Open menu"><IconMenu /></button>
            <span className="show-nav cluster" style={{ gap: '1.35rem', flexWrap: 'nowrap' }}>
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} className="nav-link"
                         onMouseEnter={() => setMegaSlug(n.isCategory ? headerCats.find((c) => `/shop/${c.slug}` === n.to)?.slug ?? null : null)}>
                  {n.label}
                </NavLink>
              ))}
            </span>
          </nav>

          <Wordmark />

          {/* right */}
          <div className="cluster" style={{ justifyContent: 'flex-end', gap: '0.25rem' }}>
            <span className="show-nav cluster" style={{ gap: '1.35rem', marginRight: '0.75rem', flexWrap: 'nowrap' }}>
              {NAV_RIGHT_SHOWN.map((n) => <NavLink key={n.to} to={n.to} className="nav-link">{n.label}</NavLink>)}
            </span>
            <button type="button" className="icon-btn" aria-label="Search" onClick={() => setSearchOpen(true)}><IconSearch /></button>
            <Link to="/account" className="icon-btn show-nav" aria-label={user ? `Your account, ${user.name}` : API_ENABLED ? 'Sign in' : 'Account'}
                  style={{ position: 'relative' }}>
              <IconUser />
              {user && <span aria-hidden="true" className="header-signed-in" />}
            </Link>
            <Link to="/wishlist" className="icon-btn show-nav" aria-label={`Wishlist, ${wishlist.length} saved`} style={{ position: 'relative' }}>
              <IconHeart />
              {wishlist.length > 0 && <Dot n={wishlist.length} />}
            </Link>
            <button className="icon-btn" onClick={() => setOpen(true)} aria-label={`Bag, ${count} items`} style={{ position: 'relative' }}>
              <IconBag />
              {count > 0 && <Dot n={count} />}
            </button>
          </div>
        </div>

        {megaOpen && headerCats.length > 0 && <MegaMenu categories={headerCats} all={all} active={megaSlug} onClose={closeMega} />}
      </header>
      {/* Below the header, above the page: dims what the panel is not, and a
          click on it closes the panel. */}
      {megaOpen && headerCats.length > 0 && <div className="mega-backdrop" aria-hidden="true" onClick={closeMega} />}

      {menuOpen && <MobileMenu categories={top} onClose={() => setMenuOpen(false)} />}
      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
    </>
  );
}

const Dot = ({ n }: { n: number }) => (
  <span aria-hidden="true" style={{
    position: 'absolute', top: 4, right: 2, minWidth: 16, height: 16, padding: '0 4px',
    display: 'grid', placeItems: 'center', borderRadius: 'var(--radius-pill)',
    background: 'var(--color-accent)', color: '#fff', fontSize: 9, fontWeight: 600, lineHeight: 1,
  }}>{n}</span>
);

/* Newest pieces for one category's panel. One cache key per category, shared
   by the panel and the prefetch below, so moving between nav items paints at
   once. Preview mode answers synchronously from the designed catalogue. */
const MEGA_PIECES = 4;
const megaQuery = (slug: string) => ({ category: slug, sort: 'newest' as const, limit: MEGA_PIECES, page: 1 });
function useMegaPieces(slug: string) {
  return useQuery<Product[]>(`mega:${slug}`, () => listProducts(megaQuery(slug)).then((p) => p.items),
    { initial: instant?.list(megaQuery(slug)).items });
}

/* Renders nothing: warms every header category's pieces as the menu opens. */
function MegaPrefetch({ slug }: { slug: string }) {
  useMegaPieces(slug);
  return null;
}

function MegaMenu({ categories, all, active, onClose }: {
  categories: CategoryInfo[]; all: CategoryInfo[]; active: string | null; onClose: () => void;
}) {
  /* The panel hangs off a sticky header, so the page would scroll away
     underneath it. Scrolling the page (past a small jitter allowance) or Esc
     closes it instead. The panel's own scroll, on a short window, does not
     reach the window. */
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const startY = window.scrollY;
    const onScroll = () => { if (Math.abs(window.scrollY - startY) > 8) close.current(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const category = categories.find((c) => c.slug === active) ?? categories[0];
  const subcategories = all.filter((c) => c.parentId === category.id);

  return (
    <div className="mega" onMouseLeave={onClose}>
      {categories.map((c) => <MegaPrefetch key={c.slug} slug={c.slug} />)}
      <div className="container mega__inner">
        <div className="mega__intro stack-sm">
          <h3 className="t-h3">{category.name}</h3>
          {category.tagline && <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>{category.tagline}</p>}
          <ul className="mega__links">
            <li><Link to={`/shop/${category.slug}`} className="link" onClick={onClose}>Shop all {category.name}</Link></li>
            {subcategories.map((c) => (
              <li key={c.slug}><Link to={`/shop/${c.slug}`} className="link-quiet" onClick={onClose}>{c.name}</Link></li>
            ))}
            <li><Link to="/custom" className="link-quiet" onClick={onClose}>Made to measure</Link></li>
          </ul>
        </div>
        <MegaPieces key={category.slug} category={category} onClose={onClose} />
      </div>
    </div>
  );
}

/* The category's newest pieces at their own 3:4 crop — a fixed frame, so
   nothing is cut and nothing moves while photos load. A category with no
   published pieces yet shows its own picture (4:5) instead. */
function MegaPieces({ category, onClose }: { category: CategoryInfo; onClose: () => void }) {
  const q = useMegaPieces(category.slug);
  if (q.loading) {
    return (
      <div className="mega__pieces" aria-busy="true">
        {Array.from({ length: MEGA_PIECES }, (_, i) => <div key={i} className="mega__piece"><div className="media mega__shot" /></div>)}
      </div>
    );
  }
  const pieces = q.data ?? [];
  if (!pieces.length) {
    return (
      <div className="mega__pieces">
        <Link to={`/shop/${category.slug}`} className="group mega__piece mega__piece--category" onClick={onClose}>
          <div className="media mega__shot media-zoom"><CategoryImage category={category} sizes={SIZES.third} /></div>
          <p className="t-meta">New pieces are on the frame.</p>
        </Link>
      </div>
    );
  }
  return (
    <div className="mega__pieces">
      {pieces.map((p) => (
        <Link key={p.id} to={`/product/${p.slug}`} className="group mega__piece" onClick={onClose}>
          <div className="media mega__shot media-zoom">
            <ProductImage shot={shotsFor(p, 1)[0]} alt="" sizes="16rem" />
          </div>
          <p className="t-sm mega__title">{p.title}</p>
          <Price price={p.price} compareAt={p.compareAt} from={p.priceFrom} className="t-meta" />
        </Link>
      ))}
    </div>
  );
}

function MobileMenu({ categories, onClose }: { categories: CategoryInfo[]; onClose: () => void }) {
  const signedIn = useAuth((s) => !!s.user);
  /* The drawer has room for every category, not just the header's four. */
  const navVisible = useNavVisible();
  const allNav = [NEW_ARRIVALS, ...categoryNav(categories), ...NAV_RIGHT].filter((n) => navVisible(n.to));
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="drawer drawer-left" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="drawer__head">
          <Wordmark size="sm" />
          <button className="icon-btn" onClick={onClose} aria-label="Close menu"><IconClose /></button>
        </div>
        <nav className="drawer__body">
          <ul className="stack">
            {allNav.map((n) => (
              <li key={n.to} style={{ borderBottom: '1px solid var(--color-line)' }}>
                <Link to={n.to} onClick={onClose}
                      className="t-h3" style={{ display: 'block', padding: '1rem 0' }}>{n.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="drawer__foot cluster" style={{ justifyContent: 'space-between' }}>
          <Link to="/account" onClick={onClose} className="eyebrow">{signedIn || !API_ENABLED ? 'Account' : 'Sign in'}</Link>
          <Link to="/wishlist" onClick={onClose} className="eyebrow">Wishlist</Link>
        </div>
      </div>
    </>
  );
}
