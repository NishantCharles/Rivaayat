import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminQuestionService } from '@/services/question.service'
import type { AdminQuestion, QuestionStatus } from '@/services/question.service'
import Pagination from '@/components/admin/Pagination'
import ConfirmModal from '@/components/admin/ConfirmModal'
import { getErrorMessage } from '@/lib/error'
import { btnType } from '@/lib/ui'
import ListError from '@/components/admin/ListError'
import { capInput } from '@/lib/capitalize'

const cardStyle: React.CSSProperties = { background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-sm)', overflow: 'hidden', marginBottom: '1.5rem' }
const btnPrimary: React.CSSProperties = { background: 'var(--color-primary)', color: 'white', padding: '0.625rem 1.25rem', borderRadius: 'var(--radius-md)', fontWeight: 600, border: 'none', cursor: 'pointer', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', minHeight: '2.75rem', ...btnType }
const btnSmall: React.CSSProperties = { background: 'transparent', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '0.5rem 0.75rem', fontSize: '0.8125rem', cursor: 'pointer', fontFamily: 'var(--font-body)', color: 'var(--color-text)', minHeight: '2.75rem', ...btnType }
const btnDanger: React.CSSProperties = { ...btnSmall, color: 'var(--color-error)', borderColor: 'var(--color-error-border)', ...btnType }
const chipStyle = (on: boolean): React.CSSProperties => ({
  padding: '0.5rem 0.875rem', borderRadius: '999px', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer',
  fontFamily: 'var(--font-body)', minHeight: '2.75rem',
  border: `1px solid ${on ? 'var(--color-primary)' : 'var(--color-border)'}`,
  background: on ? 'var(--color-primary)' : 'transparent',
  color: on ? 'white' : 'var(--color-text)',
})

const LIMIT = 10

const STATUS_STYLES: Record<QuestionStatus, { bg: string; color: string; label: string }> = {
  pending: { bg: 'var(--color-marigold-bg)', color: 'var(--color-marigold-text)', label: 'Pending' },
  approved: { bg: 'var(--color-success-bg)', color: 'var(--color-success)', label: 'Published' },
  rejected: { bg: 'var(--color-error-bg)', color: 'var(--color-error)', label: 'Rejected' },
}

const FILTERS: { label: string; value: QuestionStatus | '' }[] = [
  { label: 'Pending', value: 'pending' },
  { label: 'Published', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'All', value: '' },
]

/**
 * Moderating customer questions — the other half of FR-13.5.
 *
 * Answering publishes in one step. Writing a reply and then having to approve
 * separately is the kind of second action people forget, leaving a written
 * answer that nobody ever sees.
 */
export default function AdminQuestionsPage() {
  const qc = useQueryClient()
  const [status, setStatus] = useState<QuestionStatus | ''>('pending')
  const [page, setPage] = useState(1)
  const [answering, setAnswering] = useState<AdminQuestion | null>(null)
  const [draft, setDraft] = useState('')
  const [formError, setFormError] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const { data, isLoading, isError, error: loadError, refetch } = useQuery({
    queryKey: ['admin', 'questions', status, page],
    queryFn: () => adminQuestionService.getAll({ page, limit: LIMIT, ...(status ? { status } : {}) }),
    placeholderData: (prev) => prev,
  })

  const questions = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = data?.totalPages ?? 1

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'questions'] })

  const answerMut = useMutation({
    mutationFn: () => adminQuestionService.answer(answering!.id, draft.trim()),
    onSuccess: () => { invalidate(); setAnswering(null) },
    onError: (e: unknown) => setFormError(getErrorMessage(e)),
  })

  const statusMut = useMutation({
    mutationFn: ({ id, next }: { id: string; next: QuestionStatus }) =>
      adminQuestionService.setStatus(id, next),
    onSuccess: invalidate,
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminQuestionService.remove(id),
    onSuccess: () => { invalidate(); setConfirmId(null) },
  })

  function openAnswer(q: AdminQuestion) {
    setAnswering(q)
    setDraft(q.answer ?? '')
    setFormError('')
  }

  return (
    <div className="admin-page">
      <style>{`
        @media (max-width: 767px) {
          .q-row { flex-direction: column; align-items: stretch !important; }
          .q-actions { width: 100%; }
          .q-actions button { flex: 1; }
        }
      `}</style>

      <div className="admin-page-header">
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.75rem', fontWeight: 400, color: 'var(--color-text)', margin: 0 }}>Questions</h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
            Customer questions on product pages. Nothing is public until it is published.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {FILTERS.map((f) => (
          <button key={f.value} style={chipStyle(status === f.value)} onClick={() => { setStatus(f.value); setPage(1) }}>
            {f.label}
          </button>
        ))}
      </div>

      <div style={cardStyle}>
        {isError ? (
          <ListError error={loadError} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>Loading questions...</div>
        ) : questions.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            {status === 'pending' ? 'Nothing waiting for moderation.' : 'No questions here.'}
          </div>
        ) : (
          questions.map((q, i) => {
            const st = STATUS_STYLES[q.status]
            return (
              <div
                key={q.id}
                className="q-row"
                style={{ padding: '1rem 1.25rem', borderTop: i === 0 ? 'none' : '1px solid var(--color-border)', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.375rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '0.125rem 0.5rem', borderRadius: '999px', background: st.bg, color: st.color }}>
                      {st.label}
                    </span>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                      {q.product?.name ?? 'Unknown product'}
                    </span>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                      · {q.user?.name || q.user?.email || 'Customer'} · {new Date(q.createdAt).toLocaleDateString('en-IN')}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.9375rem', fontWeight: 600, marginBottom: q.answer ? '0.5rem' : 0 }}>
                    {q.question}
                  </div>

                  {q.answer && (
                    <div style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', paddingLeft: '0.75rem', borderLeft: '2px solid var(--color-border-strong)' }}>
                      {q.answer}
                    </div>
                  )}
                </div>

                <div className="q-actions" style={{ display: 'flex', gap: '0.5rem', flexShrink: 0, flexWrap: 'wrap' }}>
                  <button style={btnSmall} onClick={() => openAnswer(q)}>
                    {q.answer ? 'Edit answer' : 'Answer'}
                  </button>
                  {q.status !== 'approved' && (
                    <button style={btnSmall} disabled={statusMut.isPending} onClick={() => statusMut.mutate({ id: q.id, next: 'approved' })}>
                      Publish
                    </button>
                  )}
                  {q.status !== 'rejected' && (
                    <button style={btnSmall} disabled={statusMut.isPending} onClick={() => statusMut.mutate({ id: q.id, next: 'rejected' })}>
                      Reject
                    </button>
                  )}
                  <button style={btnDanger} onClick={() => setConfirmId(q.id)}>Delete</button>
                </div>
              </div>
            )
          })
        )}
      </div>

      <Pagination page={page} totalPages={totalPages} total={total} limit={LIMIT} onPageChange={setPage} />

      {answering && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgb(26 23 20 / 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          onClick={() => setAnswering(null)}
        >
          <div
            style={{ background: 'white', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)', width: '100%', maxWidth: '560px', maxHeight: '92vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid var(--color-border)' }}>
              <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.25rem', fontWeight: 400, margin: 0 }}>Answer</h3>
              <p style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', margin: '0.25rem 0 0' }}>
                {answering.product?.name}
              </p>
            </div>

            <div style={{ padding: '1.5rem' }}>
              {formError && (
                <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: 'var(--color-error-bg)', color: 'var(--color-error)', fontSize: '0.875rem' }}>
                  {formError}
                </div>
              )}

              <div style={{ padding: '0.75rem', background: 'var(--color-surface-raised)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', marginBottom: '1rem' }}>
                {answering.question}
              </div>

              <textarea
                style={{ width: '100%', minHeight: '8rem', padding: '0.625rem 0.75rem', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.9375rem', fontFamily: 'var(--font-body)', boxSizing: 'border-box', resize: 'vertical' }}
                value={draft}
                onChange={(e) => setDraft(capInput(e, 'first'))}
                placeholder="Your reply — this appears on the product page"
                maxLength={2000}
                autoFocus
              />
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>
                {answering.status === 'pending'
                  ? 'Saving also publishes this question.'
                  : 'This question is already published.'}
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button style={btnSmall} onClick={() => setAnswering(null)}>Cancel</button>
                <button
                  style={{ ...btnPrimary, opacity: answerMut.isPending || draft.trim().length < 2 ? 0.6 : 1 }}
                  disabled={answerMut.isPending || draft.trim().length < 2}
                  onClick={() => { setFormError(''); answerMut.mutate() }}
                >
                  {answerMut.isPending ? 'Saving...' : 'Save answer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmId !== null}
        title="Delete question?"
        message="The question and its answer are removed for good. Rejecting hides it without deleting."
        confirmLabel="Delete"
        onCancel={() => { setConfirmId(null); deleteMut.reset() }}
        onConfirm={() => confirmId && deleteMut.mutate(confirmId)}
        isPending={deleteMut.isPending}
        error={deleteMut.isError ? getErrorMessage(deleteMut.error) : undefined}
      />
    </div>
  )
}
