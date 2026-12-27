export const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50] as const

export type PageSize = (typeof PAGE_SIZE_OPTIONS)[number]

export const DEFAULT_PAGE_SIZE: PageSize = 20

export function isPageSize(value: unknown): value is PageSize {
  return (
    typeof value === "number" &&
    (PAGE_SIZE_OPTIONS as readonly number[]).includes(value)
  )
}

export function getTotalPages(totalItems: number, pageSize: number): number {
  if (totalItems <= 0 || pageSize <= 0) return 1
  return Math.max(1, Math.ceil(totalItems / pageSize))
}

export function clampPage(page: number, totalPages: number): number {
  if (!Number.isFinite(page)) return 1
  const safeTotal = Math.max(1, totalPages)
  const truncated = Math.trunc(page)
  return Math.min(Math.max(truncated, 1), safeTotal)
}

export interface PaginatedItems<T> {
  items: T[]
  page: number
  totalPages: number
}

// Slices an already filtered and ordered collection. Never returns an empty
// page when there are items: an out-of-range page clamps to the last page.
export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number,
): PaginatedItems<T> {
  const safePageSize = pageSize > 0 ? pageSize : DEFAULT_PAGE_SIZE
  const totalPages = getTotalPages(items.length, safePageSize)
  const safePage = clampPage(page, totalPages)
  const start = (safePage - 1) * safePageSize
  return {
    items: items.slice(start, start + safePageSize),
    page: safePage,
    totalPages,
  }
}
