import type { Permission } from '@/services/admin.service'

/**
 * Groups a flat permission list by its `groupName`, preserving first-seen order.
 *
 * The API returns permissions ordered by group then label, so this keeps that
 * order rather than sorting alphabetically. Shared by the Permissions page and
 * the role editor so both show the same grouping.
 */
export function groupPermissions(list: Permission[]) {
  const groups = new Map<string, Permission[]>()
  for (const p of list) {
    const existing = groups.get(p.groupName)
    if (existing) existing.push(p)
    else groups.set(p.groupName, [p])
  }
  return [...groups.entries()].map(([group, permissions]) => ({ group, permissions }))
}
