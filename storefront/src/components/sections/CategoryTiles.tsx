import { Link } from 'react-router-dom';
import { SectionHead } from '@/components/primitives/SectionHead';
import { Reveal } from '@/components/primitives/Reveal';
import { CategoryImage } from '@/components/primitives/CategoryImage';
import { SIZES } from '@/lib/image';
import { useQuery } from '@/lib/useQuery';
import { useCategories } from '@/lib/useCategories';
import { categoryCounts, instant } from '@/api/catalogue';

/* The designed headline counts the tiles ("Four ways in"); the live store has
   however many top-level categories the admin made, so the number follows. */
const COUNT_WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

/* [EOI] "Shop the look" tiles + [CHA] overlay-titled category blocks. */
export function CategoryTiles({ limit = 4 }: { limit?: number }) {
  /* The shop's own categories in the admin's order; the art and taglines are
     designed unless the admin uploaded an image or wrote a description. */
  const { top } = useCategories();
  const shown = top.slice(0, limit);
  const slugs = shown.map((c) => c.slug);
  const counts = useQuery(slugs.length ? `category-counts:${slugs.join(',')}` : null, () => categoryCounts(slugs),
    { initial: instant?.counts(slugs) });
  if (shown.length === 0) return null;

  const title = COUNT_WORDS[shown.length] ? `${COUNT_WORDS[shown.length]} ways in` : 'Every way in';
  return (
    <section className="section-lg">
      <div className="container">
        <SectionHead eyebrow="Shop by garment" title={title} link="/shop/all" linkLabel="View everything" />
        <div className="grid-tiles-4">
          {shown.map((c, i) => (
            <Reveal key={c.slug} delay={(i % 4) * 90}>
              <Link to={`/shop/${c.slug}`} className="group" style={{ display: 'block', position: 'relative' }}>
                <div className="media media-portrait media-zoom scrim">
                  <CategoryImage category={c} sizes={SIZES.third} />
                </div>
                <div className="overlay-content overlay-bl" style={{ padding: '1.5rem' }}>
                  {counts.data?.[c.slug] !== undefined && (
                    <p className="eyebrow" style={{ marginBottom: '0.4rem' }}>
                      {counts.data[c.slug]} {counts.data[c.slug] === 1 ? 'piece' : 'pieces'}
                    </p>
                  )}
                  <h3 className="t-h2" style={{ color: 'var(--color-canvas)' }}>{c.name}</h3>
                  {c.tagline && <p className="t-sm tile-tagline" style={{ color: 'rgb(255 255 255 / 0.82)', maxWidth: '26ch', marginTop: '0.35rem' }}>{c.tagline}</p>}
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
