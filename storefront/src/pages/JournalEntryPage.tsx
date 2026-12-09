import { Link, useParams } from 'react-router-dom';
import { journal } from '@/data/products';
import { Img } from '@/components/primitives/Img';
import { ButtonLink } from '@/components/primitives/Button';
import { journalArt } from '@/data/journalImages';
import { SIZES } from '@/lib/image';
import { formatDate } from '@/lib/utils';
import { NotFoundPage } from './NotFoundPage';

/* One journal entry. The entries carry a title, byline and excerpt but no body
   yet, so the page shows what exists and says plainly that the rest is being
   written — the same convention as PlaceholderPage — rather than letting the
   home page and journal cards fall through to the 404. An unknown slug is
   still a 404. */
export function JournalEntryPage() {
  const { slug } = useParams();
  const post = journal.find((p) => p.slug === slug);
  if (!post) return <NotFoundPage />;
  const others = journal.filter((p) => p.slug !== post.slug);

  return (
    <article>
      <header className="scheme-alabaster" style={{ paddingBlock: 'clamp(2.5rem, 6vw, 4.5rem)', borderBottom: '1px solid var(--color-line)' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <Link to="/journal" className="eyebrow link-quiet">The Journal</Link>
          <h1 className="t-display" style={{ margin: '0.75rem auto' }}>{post.title}</h1>
          <p className="t-meta">{formatDate(post.date)} · {post.author} · {post.readMinutes} min</p>
        </div>
      </header>

      <section className="container section">
        <div className="media media-editorial" style={{ maxWidth: '64rem', marginInline: 'auto' }}>
          <Img {...journalArt(post)} profile="journal" sizes={SIZES.full} alt="" eager />
        </div>
        <div className="stack-md" style={{ maxWidth: '40rem', marginInline: 'auto', marginTop: 'var(--section-y)', textAlign: 'center' }}>
          <p className="t-lead">{post.excerpt}</p>
          <p className="eyebrow">The full entry is being written</p>
          <div className="cluster" style={{ justifyContent: 'center', gap: '0.75rem' }}>
            <ButtonLink to="/journal">All entries</ButtonLink>
            <Link to="/shop/all" className="btn btn-secondary">Browse the collection</Link>
          </div>
        </div>
      </section>

      {others.length > 0 && (
        <section className="container section" style={{ borderTop: '1px solid var(--color-line)' }}>
          <p className="eyebrow" style={{ marginBottom: '1.5rem' }}>More from the workroom</p>
          <div className="grid-tiles">
            {others.map((p) => (
              <Link key={p.slug} to={`/journal/${p.slug}`} className="group stack-md" style={{ display: 'block' }}>
                <div className="media media-editorial media-zoom">
                  <Img {...journalArt(p)} profile="journal" sizes={SIZES.third} alt="" />
                </div>
                <div className="stack-xs">
                  <p className="t-meta">{formatDate(p.date)} · {p.readMinutes} min</p>
                  <h3 className="t-h3">{p.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
