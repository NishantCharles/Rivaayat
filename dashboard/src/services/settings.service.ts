import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types/api.types'

export interface Setting {
  key: string
  /** Always a string, whatever `valueType` says — the column is TEXT. */
  value: string
  label: string
  description: string
  valueType: 'boolean' | 'number' | 'string'
  updatedAt: string
}

/** The handful of settings the storefront is allowed to read. */
export interface PublicSettings {
  exchangeEnabled: boolean
}

export const settingsService = {
  public: () =>
    api.get<ApiResponse<PublicSettings>>('/settings/public').then((r) => r.data.data),
}

export const adminSettingsService = {
  getAll: () => api.get<ApiResponse<Setting[]>>('/admin/settings').then((r) => r.data.data),

  /**
   * Send only the keys that changed.
   *
   * ⚠️ Values are strings even for booleans (`'true'` / `'false'`). The API
   * validates each one against its row's `valueType` and rejects an unknown key
   * with a 400 — settings are created by migration, never by this call.
   */
  update: (settings: Record<string, string>) =>
    api.patch<ApiResponse<Setting[]>>('/admin/settings', { settings }).then((r) => r.data.data),
}
