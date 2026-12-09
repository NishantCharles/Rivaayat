import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types/api.types'
// PaginatedResponse lives in admin.service — the same envelope every admin list uses
import type { PaginatedResponse } from '@/services/admin.service'

export type QuestionStatus = 'pending' | 'approved' | 'rejected'

/** What a product page shows — deliberately no email, only a first name. */
export interface PublicQuestion {
  id: string
  question: string
  answer: string | null
  askedBy: string
  createdAt: string
  answeredAt: string | null
}

/** The moderation view, with who asked and about what. */
export interface AdminQuestion {
  id: string
  productId: string
  userId: string
  question: string
  answer: string | null
  answeredBy: string | null
  answeredAt: string | null
  status: QuestionStatus
  createdAt: string
  user?: { name: string; email: string }
  product?: { id: string; name: string; slug: string }
}

export const questionService = {
  /** Public: approved questions for one product. */
  byProduct: (productId: string) =>
    api.get<ApiResponse<PublicQuestion[]>>(`/questions/product/${productId}`).then((r) => r.data.data),

  ask: (productId: string, question: string) =>
    api.post<ApiResponse<AdminQuestion>>('/questions', { productId, question }).then((r) => r.data.data),

  mine: () => api.get<ApiResponse<AdminQuestion[]>>('/questions/mine').then((r) => r.data.data),
}

export const adminQuestionService = {
  getAll: (params?: { page?: number; limit?: number; status?: QuestionStatus }) =>
    api.get<ApiResponse<PaginatedResponse<AdminQuestion>>>('/questions/admin/all', { params }).then((r) => r.data.data),

  /** Answering publishes it too — the API approves a pending question on answer. */
  answer: (id: string, answer: string) =>
    api.patch<ApiResponse<AdminQuestion>>(`/questions/${id}/answer`, { answer }).then((r) => r.data.data),

  setStatus: (id: string, status: QuestionStatus) =>
    api.patch<ApiResponse<AdminQuestion>>(`/questions/${id}/status`, { status }).then((r) => r.data.data),

  remove: (id: string) => api.delete(`/questions/${id}`),
}
