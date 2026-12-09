import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/data/types';
import { Rating } from '@/components/primitives/Rating';
import { Button } from '@/components/primitives/Button';
import { IconStar } from '@/components/primitives/Icon';
import { Notice, LoadError } from '@/components/primitives/States';
import { submitReview, type Review } from '@/api/catalogue';
import { errorText } from '@/api/client';
import { useAuth } from '@/store/auth';
import { formatDate } from '@/lib/utils';

export function reviewSummary(reviews: Review[] | undefined) {
  const count = reviews?.length ?? 0;
  const value = count ? reviews!.reduce((n, r) => n + r.rating, 0) / count : 0;
  return { value: Math.round(value * 10) / 10, count };
}

/* FR-2.4 — approved reviews, and the form that sends a new one to moderation.
   A submitted review is not shown back at once: the API holds it as pending
   until staff approve it, and saying so plainly avoids a customer thinking it
   was lost and posting it three times. */
export function Reviews({ product, reviews, error, onRetry }: {
  product: Product;
  reviews: Review[] | undefined;
  error: unknown;
  onRetry: () => void;
}) {
  const user = useAuth((s) => s.user);
  const { value, count } = reviewSummary(reviews);

  return (
    <section className="section-lg" id="reviews" style={{ scrollMarginTop: '6rem' }}>
      <div className="container">
        <div className="reviews">
          <header className="stack-sm">
            <p className="eyebrow">Reviews</p>
            <h2 className="t-h2">What people said</h2>
            {count > 0 ? (
              <div className="cluster" style={{ gap: '0.75rem' }}>
                <span className="t-h3">{value.toFixed(1)}</span>
                <Rating value={value} count={count} />
              </div>
            ) : !error && reviews && (
              <p className="t-sm" style={{ color: 'var(--color-ink-muted)' }}>No reviews yet — yours would be the first.</p>
            )}
            <div style={{ paddingTop: '1rem' }}>
              {user ? <ReviewForm productId={product.id} /> : (
                <p className="t-sm">
                  <Link className="link" to={`/account/login?next=${encodeURIComponent(`/product/${product.slug}#reviews`)}`}>Sign in</Link>
                  {' '}to write a review.
                </p>
              )}
            </div>
          </header>

          <div>
            {error ? <LoadError error={error} onRetry={onRetry} title="Reviews did not load" />
              : !reviews ? <p className="t-meta">Loading reviews…</p>
              : (
                <ul className="reviews__list">
                  {reviews.map((r) => (
                    <li key={r.id} className="review">
                      <div className="cluster" style={{ justifyContent: 'space-between' }}>
                        <Rating value={r.rating} />
                        <span className="t-meta">{formatDate(r.createdAt)}</span>
                      </div>
                      {r.comment && <p className="t-sm" style={{ marginTop: '0.6rem', whiteSpace: 'pre-line' }}>{r.comment}</p>}
                      <p className="t-meta" style={{ marginTop: '0.5rem' }}>Verified Rivaayat customer</p>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        </div>
      </div>
    </section>
  );
}

function ReviewForm({ productId }: { productId: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  if (state === 'sent') {
    return <Notice tone="success">Thank you. Your review is with our team and will appear here once it has been read.</Notice>;
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) { setError('Choose a rating from one to five stars.'); return; }
    setError('');
    setState('sending');
    try {
      await submitReview(productId, rating, comment);
      setState('sent');
    } catch (err) {
      setError(errorText(err));
      setState('idle');
    }
  };

  const shown = hover || rating;
  return (
    <form className="stack-sm" onSubmit={submit} noValidate>
      <fieldset>
        <legend className="field-label">Your rating</legend>
        <div className="star-input" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} onMouseEnter={() => setHover(n)} title={`${n} star${n > 1 ? 's' : ''}`}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <IconStar size={22} filled={n <= shown} />
              <span className="sr-only">{n} star{n > 1 ? 's' : ''}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="field-label" htmlFor="review-comment">Your review <span style={{ textTransform: 'none', letterSpacing: 0 }}>(optional)</span></label>
        <textarea id="review-comment" className="textarea" maxLength={2000} value={comment}
                  onChange={(e) => setComment(e.target.value)} placeholder="The fit, the fabric, the occasion…" />
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div><Button type="submit" variant="secondary" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Submit review'}</Button></div>
    </form>
  );
}
