import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types/api.types'

/** A product as it appears inside a collection editor — deliberately lean. */
export interface CollectionProduct {
  id: string
  name: string
  status?: 'draft' | 'published' | 'archived'
  basePrice: string
  imageUrl: string | null
  isSale?: boolean
}

export interface Collection {
  id: string
  slug: string
  name: string
  description: string
  imageUrl: string | null
  isActive: boolean
  sortOrder: number
  validFrom: string | null
  validTo: string | null
  productCount: number
  /**
   * Computed by the API, not just `isActive` — a collection can be switched on
   * and still read "Scheduled" or "Expired".
   */
  status: 'Live' | 'Scheduled' | 'Expired' | 'Off'
  createdAt: string
  updatedAt: string
}

export interface CollectionDetail extends Omit<Collection, 'productCount' | 'status'> {
  products: CollectionProduct[]
}

/** What the storefront sees: live collections only. */
export const collectionService = {
  live: () => api.get<ApiResponse<Collection[]>>('/collections').then((r) => r.data.data),
  bySlug: (slug: string) =>
    api.get<ApiResponse<CollectionDetail>>(`/collections/${slug}`).then((r) => r.data.data),
}

export const adminCollectionService = {
  getAll: () => api.get<ApiResponse<Collection[]>>('/collections/admin/all').then((r) => r.data.data),

  getOne: (id: string) =>
    api.get<ApiResponse<CollectionDetail>>(`/collections/admin/${id}`).then((r) => r.data.data),

  create: (data: Partial<Collection>) =>
    api.post<ApiResponse<Collection>>('/collections', data).then((r) => r.data.data),

  update: (id: string, data: Partial<Collection>) =>
    api.patch<ApiResponse<Collection>>(`/collections/${id}`, data).then((r) => r.data.data),

  /**
   * ⚠️ PUT, and the **array order is the display order**. This replaces the
   * whole membership — sending a subset removes everything else.
   */
  setProducts: (id: string, productIds: string[]) =>
    api.put<ApiResponse<CollectionDetail>>(`/collections/${id}/products`, { productIds })
      .then((r) => r.data.data),

  remove: (id: string) => api.delete(`/collections/${id}`),
}
