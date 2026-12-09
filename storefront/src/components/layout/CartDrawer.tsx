import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart, cartTotal, cartCount } from '@/store/cart';
import { useBodyLock } from '@/lib/useBodyLock';
import { removeFromBag, refreshBag, setBagQty } from '@/lib/bag';
import { useQuery } from '@/lib/useQuery';
import { API_ENABLED } from '@/lib/config';
import { domesticFreeShippingThreshold } from '@/api/orders';
import { IconClose, IconPlus, IconMinus, IconTruck } from '@/components/primitives/Icon';
import { Button, ButtonLink } from '@/components/primitives/Button';
import { Notice } from '@/components/primitives/States';
import { Approx, CurrencySelect } from '@/components/checkout/Currency';
import { inr } from '@/lib/utils';
import { asset } from '@/lib/image';

/* The designed catalogue's promise. In API mode the figure is the shop's own
   (the India shipping zone's free-delivery threshold), and the bar is hidden
   when no zone offers one — it must never promise free delivery the checkout
   will then charge for. */
const PREVIEW_FREE_SHIPPING = 25000;

export function CartDrawer() {
  const { lines, open, setOpen, error, setError } = useCart();
  const navigate = useNavigate();
  useBodyLock(open);

  /* Opening the bag re-reads it: a price may have moved or a size sold out
     since the page loaded. */
  useEffect(() => { if (open) void refreshBag(); }, [open]);

  /* A modal dialog closes on Escape, like Quick view and Search do. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); setError(''); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen, setError]);

  const threshold = useQuery(API_ENABLED && open ? 'shipping:free-threshold' : null, domesticFreeShippingThreshold, { ttl: 10 * 60_000 });
  const freeAt = API_ENABLED ? threshold.data ?? null : PREVIEW_FREE_SHIPPING;

  if (!open) return null;

  const close = () => { setOpen(false); setError(''); };
  const total = cartTotal(lines);
  const toFree = freeAt ? Math.max(0, freeAt - total) : 0;
  const pct = freeAt ? Math.min(100, (total / freeAt) * 100) : 0;
  const blocked = lines.some((l) => l.unavailable || l.pending);

  const checkout = () => {
    close();
    navigate('/checkout');
  };

  return (
    <>
      <div className="backdrop" onClick={close} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Shopping bag">
        <div className="drawer__head">
          <p className="eyebrow">Your bag ({cartCount(lines)})</p>
          {/* Focus moves into the dialog when it opens, so keyboard and screen
              reader users land in the bag rather than behind it. */}
          <button className="icon-btn" onClick={close} aria-label="Close bag" autoFocus><IconClose /></button>
        </div>

        {lines.length > 0 && freeAt && (
          <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--color-line)', background: 'var(--color-alabaster)' }}>
            <p className="t-meta cluster" style={{ gap: '0.5rem', marginBottom: '0.6rem' }}>
              <IconTruck size={16} />
              {toFree > 0 ? <>Add <strong style={{ color: 'var(--color-ink)' }}>{inr(toFree)}</strong> for complimentary shipping</> : 'Complimentary shipping unlocked'}
            </p>
            <div style={{ height: 2, background: 'var(--color-line)' }}>
              <div style={{ height: '100%', width: `${pct}%`, background: 'var(--color-accent)', transition: 'width var(--dur-slow) var(--ease-brand)' }} />
            </div>
          </div>
        )}

        <div className="drawer__body">
          {error && <Notice tone="error" className="bag-notice">{error}</Notice>}
          {lines.length === 0 ? (
            <div className="stack-md" style={{ textAlign: 'center', paddingTop: '3rem' }}>
              <p className="t-h3">Your bag is empty</p>
              <p className="t-sm" style={{ color: 'var(--color-ink-muted)' }}>Nothing chosen yet.</p>
              <ButtonLink to="/shop/all" variant="secondary" onClick={close}>Browse the collection</ButtonLink>
            </div>
          ) : (
            <ul className="stack-lg">
              {lines.map((l) => (
                <li key={l.key} style={{ display: 'grid', gridTemplateColumns: '5.5rem 1fr', gap: '1rem', opacity: l.pending ? 0.6 : 1 }}
                    aria-busy={l.pending || undefined}>
                  <Link to={`/product/${l.slug}`} onClick={close} className="media media-product">
                    {/* asset() — a designed-catalogue path needs the deploy base; an API URL passes through */}
                    <img src={asset(l.image)} alt={l.title} onError={(e) => {
                      /* the upload host can be down; swap once to placeholder art, never loop */
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) { img.dataset.fallback = '1'; img.src = asset('/img/cat-new.svg'); }
                    }} />
                  </Link>
                  <div className="stack-xs">
                    <div className="cluster" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                      <Link to={`/product/${l.slug}`} onClick={close} className="t-sm" style={{ color: 'var(--color-ink)' }}>{l.title}</Link>
                      <span className="t-sm">{inr(l.price * l.qty)}</span>
                    </div>
                    <p className="t-meta">{[l.color, l.size].filter(Boolean).join(' · ')}</p>
                    {l.fit && (
                      <p className="t-meta">
                        {l.fit.profileName ? `Measurements: ${l.fit.profileName}` : `${Object.keys(l.fit.values).length} measurements entered`}
                      </p>
                    )}
                    {l.unavailable && <p className="field-error" style={{ marginTop: '0.25rem' }}>{l.unavailable}</p>}
                    <div className="cluster" style={{ justifyContent: 'space-between', marginTop: '0.4rem' }}>
                      <div className="cluster" style={{ gap: 0, border: '1px solid var(--color-line)' }}>
                        <button className="icon-btn" style={{ width: '2rem', height: '2rem' }} disabled={l.pending}
                                onClick={() => void setBagQty(l.key, l.qty - 1)} aria-label="Decrease quantity"><IconMinus size={14} /></button>
                        <span className="t-sm" style={{ minWidth: '1.75rem', textAlign: 'center' }}>{l.qty}</span>
                        <button className="icon-btn" style={{ width: '2rem', height: '2rem' }} disabled={l.pending || l.qty >= 99}
                                onClick={() => void setBagQty(l.key, l.qty + 1)} aria-label="Increase quantity"><IconPlus size={14} /></button>
                      </div>
                      <button className="t-meta link-quiet" disabled={l.pending} onClick={() => void removeFromBag(l.key)}>Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="drawer__foot stack-sm">
            <div className="cluster" style={{ justifyContent: 'space-between' }}>
              <span className="eyebrow">Subtotal</span>
              <span className="t-h4">{inr(total)}</span>
            </div>
            <div className="cluster" style={{ justifyContent: 'space-between' }}>
              <CurrencySelect id="bag-currency" />
              <Approx inr={total} />
            </div>
            <p className="t-meta">
              {blocked && lines.some((l) => l.unavailable)
                ? 'Remove or change the lines marked above to check out.'
                : 'Shipping and taxes are calculated at checkout.'}
            </p>
            <Button block onClick={checkout} disabled={blocked}>Proceed to checkout</Button>
            <button className="eyebrow link-quiet" onClick={close} style={{ display: 'block', width: '100%', textAlign: 'center', paddingTop: '0.25rem' }}>
              Continue shopping
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
