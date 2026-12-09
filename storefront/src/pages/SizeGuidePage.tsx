import { Link } from 'react-router-dom';
import { ButtonLink } from '@/components/primitives/Button';
import { LoadError, PageLoading } from '@/components/primitives/States';
import { SizeChartTable, useSizeCharts } from '@/components/product/SizeChart';
import { useCategories } from '@/lib/useCategories';

/* Every category's size chart, as the admin keeps them (Size Charts in the
   panel), in the menu's order. A category without its own chart is left out
   rather than shown its parent's under its own name. */
export function SizeGuidePage() {
  const charts = useSizeCharts();
  const categories = useCategories();

  if (charts.loading) return <PageLoading label="Loading the size guide" />;
  if (charts.error) return <div className="container"><LoadError error={charts.error} onRetry={charts.reload} title="The size guide did not load" /></div>;

  const rows = charts.data ?? [];
  const sections = categories.all
    .map((c) => ({ category: c, rows: rows.filter((r) => r.categoryId === c.id) }))
    .filter((s) => s.rows.length > 0);
  /* A chart with no category (never given one, or its category was deleted —
     the FK sets it null) still describes real sizes. One whose category is
     merely switched off stays hidden with that category. */
  const general = rows.filter((r) => !r.categoryId);
  if (general.length) sections.push({ category: { id: '', slug: 'general', name: 'General sizes', tagline: '', parentId: null, imageUrl: null }, rows: general });

  return (
    <>
      <header className="scheme-alabaster" style={{ paddingBlock: 'clamp(2.5rem, 6vw, 4.5rem)', borderBottom: '1px solid var(--color-line)' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <nav className="eyebrow" aria-label="Breadcrumb" style={{ marginBottom: '1rem' }}>
            <Link to="/" className="link-quiet">Home</Link> <span aria-hidden="true">/</span> Size guide
          </nav>
          <h1 className="t-display">Size guide</h1>
          <p className="t-lead measure" style={{ margin: '1rem auto 0' }}>
            Body measurements for each standard size. Measure over a light shirt, tape snug but not tight —
            or skip sizes altogether and have the piece made to you.
          </p>
        </div>
      </header>

      <section className="container section">
        {sections.length === 0 ? (
          <div className="stack-md" style={{ textAlign: 'center', paddingBlock: '3rem' }}>
            <h2 className="t-h3">Size charts are on the way</h2>
            <p className="t-sm measure" style={{ margin: '0 auto', color: 'var(--color-ink-muted)' }}>
              Until they are published, every piece can be cut to your own measurements at no extra cost.
            </p>
            <div><ButtonLink to="/custom">Order in your measurements</ButtonLink></div>
          </div>
        ) : (
          <div className="stack-lg" style={{ maxWidth: 'var(--width-content)', marginInline: 'auto' }}>
            {sections.map(({ category, rows: own }) => (
              <article key={category.slug} id={category.slug} className="stack-sm" style={{ scrollMarginTop: '6rem' }}>
                <div className="cluster" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <h2 className="t-h3">{category.name}</h2>
                  {category.id && <Link to={`/shop/${category.slug}`} className="eyebrow link-quiet">Shop {category.name}</Link>}
                </div>
                <SizeChartTable rows={own} />
              </article>
            ))}
            <p className="t-sm" style={{ color: 'var(--color-ink-soft)' }}>
              Between two sizes? Every piece can be <Link to="/custom" className="link">made to your measurements</Link> instead.
            </p>
          </div>
        )}
      </section>
    </>
  );
}
