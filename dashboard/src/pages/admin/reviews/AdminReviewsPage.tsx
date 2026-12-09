import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminService } from '@/services/admin.service'
import Pagination from '@/components/admin/Pagination'
import ListError from '@/components/admin/ListError'

const LIMIT = 12

function StarRating({ rating }: { rating: number }) {
  return (
    <div style={{ fontSize: '1rem', letterSpacing: '0.1em' }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} style={{ color: 'var(--color-accent)' }}>{i < rating ? '★' : '☆'}</span>
      ))}
    </div>
  )
}

function SkeletonCard() {
  return (
    <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
        <div style={{ width: 48, height: 48, borderRadius: 'var(--radius-md)', background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite', flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <div style={{ height: 14, width: '55%', borderRadius: 4, background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite', marginBottom: '0.4rem' }} />
          <div style={{ height: 11, width: '35%', borderRadius: 4, background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
        </div>
      </div>
      <div style={{ height: 11, width: '45%', borderRadius: 4, background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
      <div style={{ height: 14, width: '30%', borderRadius: 4, background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
        {[100, 90, 70].map((w, i) => (
          <div key={i} style={{ height: 12, width: `${w}%`, borderRadius: 4, background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
        ))}
      </div>
      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.25rem' }}>
        <div style={{ height: 36, flex: 1, borderRadius: 'var(--radius-md)', background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
        <div style={{ height: 36, flex: 1, borderRadius: 'var(--radius-md)', background: 'linear-gradient(90deg,var(--color-border) 25%,var(--color-surface-raised) 50%,var(--color-border) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
      </div>
    </div>
  )
}

export default function AdminReviewsPage() {
  const queryClient = useQueryClient()

  const [page, setPage] = useState(1)
  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'reviews', 'pending', page],
    queryFn: () => adminService.reviews.getPending(page, LIMIT),
    placeholderData: (prev) => prev,
  })
  const reviews = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  // Moderating the last review on a page empties it; step back rather than
  // show "No pending reviews" while earlier pages still hold some.
  const afterModeration = () => {
    if (reviews.length === 1 && page > 1) setPage((p) => p - 1)
    queryClient.invalidateQueries({ queryKey: ['admin', 'reviews', 'pending'] })
  }

  const approveMutation = useMutation({
    mutationFn: (id: string) => adminService.reviews.updateStatus(id, 'approved'),
    onSuccess: afterModeration,
  })

  const rejectMutation = useMutation({
    mutationFn: (id: string) => adminService.reviews.updateStatus(id, 'rejected'),
    onSuccess: afterModeration,
  })

  const isMutating = approveMutation.isPending || rejectMutation.isPending

  return (
    <div className="admin-page">
      <style>{`@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>
          Reviews
        </h1>
        {!isLoading && (
          <span style={{ display: 'inline-block', padding: '0.2rem 0.625rem', borderRadius: 'var(--radius-full)', fontSize: '0.75rem', fontWeight: 700, background: 'var(--color-warning-bg)', color: 'var(--color-warning)' }}>
            {total} pending
          </span>
        )}
      </div>

      <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0 0 1.75rem' }}>
        Showing pending reviews awaiting moderation
      </p>

      {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap: '1.25rem' }}>
          {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : reviews.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '5rem 2rem' }}>
          <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.375rem', fontWeight: 400, color: 'var(--color-text)', marginBottom: '0.5rem' }}>
            No pending reviews
          </div>
          <div style={{ fontSize: '0.9375rem', color: 'var(--color-text-secondary)' }}>
            All reviews have been moderated.
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap: '1.25rem' }}>
          {reviews.map(review => {
            const primaryImg = review.product?.images.find(i => i.sortOrder === 0) ?? review.product?.images[0]
            const isThisApproving = approveMutation.isPending && approveMutation.variables === review.id
            const isThisRejecting = rejectMutation.isPending && rejectMutation.variables === review.id

            return (
              <div
                key={review.id}
                style={{ background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
              >
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  {primaryImg
                    ? <img src={primaryImg.url} alt={review.product?.name ?? ''} style={{ width: 48, height: 48, borderRadius: 'var(--radius-md)', objectFit: 'cover', flexShrink: 0 }} />
                    : <div style={{ width: 48, height: 48, borderRadius: 'var(--radius-md)', background: 'var(--color-surface-raised)', flexShrink: 0 }} />
                  }
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--color-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {review.product?.name ?? 'Unknown Product'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text)' }}>
                    {review.user?.name ?? 'Anonymous'}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                    {new Date(review.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                  </span>
                </div>

                <StarRating rating={review.rating} />

                {review.comment && (
                  <p style={{ margin: 0, fontSize: '1rem', color: 'var(--color-text-secondary)', lineHeight: 1.6, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {review.comment}
                  </p>
                )}

                {/* The API stores `null` when a review has no photos — and the storefront has no photo upload, so that is every review */}
                {review.photos && review.photos.length > 0 && (
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {review.photos.map((photo, idx) => (
                      <img
                        key={idx}
                        src={photo}
                        alt={`Review photo ${idx + 1}`}
                        style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 'var(--radius-md)' }}
                      />
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '0.625rem', marginTop: '0.25rem' }}>
                  <button
                    style={{ flex: 1, padding: '0.5rem 0.875rem', borderRadius: 'var(--radius-md)', border: 'none', fontWeight: 600, fontSize: '0.875rem', fontFamily: 'var(--font-body)', cursor: isMutating ? 'not-allowed' : 'pointer', background: 'var(--color-success)', color: 'white', opacity: isMutating ? 0.6 : 1 }}
                    disabled={isMutating}
                    onClick={() => approveMutation.mutate(review.id)}
                  >
                    {isThisApproving ? 'Approving...' : 'Approve'}
                  </button>
                  <button
                    style={{ flex: 1, padding: '0.5rem 0.875rem', borderRadius: 'var(--radius-md)', border: 'none', fontWeight: 600, fontSize: '0.875rem', fontFamily: 'var(--font-body)', cursor: isMutating ? 'not-allowed' : 'pointer', background: 'var(--color-error)', color: 'white', opacity: isMutating ? 0.6 : 1 }}
                    disabled={isMutating}
                    onClick={() => rejectMutation.mutate(review.id)}
                  >
                    {isThisRejecting ? 'Rejecting...' : 'Reject'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} total={total} limit={LIMIT} onPageChange={setPage} />
    </div>
  )
}
