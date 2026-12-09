import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IconClose, IconSearch } from '@/components/primitives/Icon';
import { ProductImage } from '@/components/product/ProductImage';
import { shotsFor } from '@/data/productImages';
import { useBodyLock } from '@/lib/useBodyLock';
import { inr } from '@/lib/utils';
import { suggest, type Suggestions } from '@/api/catalogue';

/* FR-2.2 — search with auto-suggest. Debounced, and each keystroke aborts the
   request before it, so a slow answer for "sh" can never land on top of the
   answer for "sherwani". Enter goes to the full results page. */
const DEBOUNCE_MS = 220;

export function SearchOverlay({ onClose }: { onClose: () => void }) {
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<Suggestions | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  useBodyLock(true);

  useEffect(() => { inputRef.current?.focus(); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const q = term.trim();
    if (q.length < 2) { setResults(null); setBusy(false); return; }
    const ctrl = new AbortController();
    setBusy(true);
    const t = window.setTimeout(() => {
      suggest(q, ctrl.signal)
        .then((r) => { if (!ctrl.signal.aborted) setResults(r); })
        .catch(() => { if (!ctrl.signal.aborted) setResults({ products: [], categories: [] }); })
        .finally(() => { if (!ctrl.signal.aborted) setBusy(false); });
    }, DEBOUNCE_MS);
    return () => { ctrl.abort(); window.clearTimeout(t); };
  }, [term]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = term.trim();
    if (!q) return;
    onClose();
    navigate(`/shop/all?q=${encodeURIComponent(q)}`);
  };

  const q = term.trim();
  const empty = results && results.products.length === 0 && results.categories.length === 0;

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="sheet-top search-sheet" role="dialog" aria-modal="true" aria-label="Search">
        <div className="container">
          <form className="search-sheet__bar" onSubmit={submit} role="search">
            <IconSearch size={22} />
            <label htmlFor="site-search" className="sr-only">Search the collection</label>
            <input id="site-search" ref={inputRef} type="search" className="search-sheet__input" autoComplete="off"
                   placeholder="Search sherwani, kurta, fabric…" value={term} maxLength={100}
                   onChange={(e) => setTerm(e.target.value)} aria-controls="search-results" />
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search"><IconClose /></button>
          </form>

          <div id="search-results" className="search-sheet__results" aria-live="polite">
            {q.length < 2 ? (
              <p className="t-meta">Type at least two letters.</p>
            ) : busy && !results ? (
              <p className="t-meta">Searching…</p>
            ) : empty ? (
              <p className="t-sm">Nothing matches “{q}”. Try a shorter word, or <Link className="link" to="/shop/all" onClick={onClose}>browse everything</Link>.</p>
            ) : results && (
              <div className="search-sheet__grid">
                {results.categories.length > 0 && (
                  <div className="stack-sm">
                    <p className="eyebrow">Categories</p>
                    <ul className="stack-xs">
                      {results.categories.map((c) => (
                        <li key={c.slug}><Link to={`/shop/${c.slug}`} onClick={onClose} className="t-sm link-quiet">{c.name}</Link></li>
                      ))}
                    </ul>
                  </div>
                )}
                {results.products.length > 0 && (
                  <div className="stack-sm">
                    <p className="eyebrow">Pieces</p>
                    <ul className="search-sheet__products">
                      {results.products.map((p) => (
                        <li key={p.id}>
                          <Link to={`/product/${p.slug}`} onClick={onClose} className="search-hit group">
                            <span className="media media-product search-hit__img">
                              <ProductImage shot={shotsFor(p)[0]} alt="" sizes="4rem" />
                            </span>
                            <span>
                              <span className="t-sm search-hit__name">{p.title}</span>
                              <span className="t-meta">{inr(p.price)}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link to={`/shop/all?q=${encodeURIComponent(q)}`} onClick={onClose} className="eyebrow link-quiet" style={{ color: 'var(--color-ink)' }}>
                      See all results for “{q}”
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
