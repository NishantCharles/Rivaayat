import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types/api.types'

export interface HomepageSection {
  id: string
  sectionKey: string
  label: string
  description: string
  isVisible: boolean
  sortOrder: number
}

/** The public shape carries only what the page needs to render. */
export type HomepageSectionOrder = Pick<HomepageSection, 'sectionKey' | 'sortOrder'>

export const homepageService = {
  /** Visible sections in order. Hidden ones are simply absent. */
  sections: () =>
    api.get<ApiResponse<HomepageSectionOrder[]>>('/homepage/sections').then((r) => r.data.data),
}

export const adminHomepageService = {
  getAll: () =>
    api.get<ApiResponse<HomepageSection[]>>('/homepage/admin/sections').then((r) => r.data.data),

  /**
   * Saves the whole layout at once — reordering always touches several rows, and
   * saving them one at a time could leave a half-applied order behind.
   */
  saveLayout: (sections: { id: string; sortOrder: number; isVisible: boolean }[]) =>
    api.patch<ApiResponse<HomepageSection[]>>('/homepage/admin/sections', { sections }).then((r) => r.data.data),
}
