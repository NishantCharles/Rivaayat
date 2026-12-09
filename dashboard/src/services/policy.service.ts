import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types/api.types'

export interface Policy {
  id: string
  slug: string
  title: string
  /** Plain text; blank lines separate paragraphs. Never HTML. */
  content: string
  isPublished: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

/** What the footer needs — no body text, just what to link to. */
export type PolicyLink = Pick<Policy, 'id' | 'slug' | 'title' | 'sortOrder'>

export const policyService = {
  /** Published pages only. Drafts are invisible to customers. */
  published: () =>
    api.get<ApiResponse<PolicyLink[]>>('/policies').then((r) => r.data.data),

  bySlug: (slug: string) =>
    api.get<ApiResponse<Policy>>(`/policies/${slug}`).then((r) => r.data.data),
}

export const adminPolicyService = {
  getAll: () => api.get<ApiResponse<Policy[]>>('/policies/admin/all').then((r) => r.data.data),

  create: (data: Partial<Policy>) =>
    api.post<ApiResponse<Policy>>('/policies', data).then((r) => r.data.data),

  update: (id: string, data: Partial<Policy>) =>
    api.patch<ApiResponse<Policy>>(`/policies/${id}`, data).then((r) => r.data.data),

  remove: (id: string) => api.delete(`/policies/${id}`),
}
