/**
 * FEAT-02 search and filter (FR-16, sprint-3-contracts §3): the criteria live in the URL (`?q=&category=&available=`)
 * so a reload keeps them. Values the server would reject are dropped when read from the URL, never sent.
 */
export type CatalogFilters = { q: string; category: string; available: '' | 'true' | 'false' }

export const noFilters: CatalogFilters = { q: '', category: '', available: '' }
export const SEARCH_MAX = 80
export const CATEGORY_MAX = 100

export function filtersFromSearch(search: string): CatalogFilters {
  const params = new URLSearchParams(search)
  const single = (key: string) => params.getAll(key).length === 1 ? params.get(key)!.trim() : ''
  const q = single('q'), category = single('category'), available = single('available')
  return {
    q: q.length <= SEARCH_MAX ? q : '',
    category: category.length <= CATEGORY_MAX ? category : '',
    available: available === 'true' || available === 'false' ? available : '',
  }
}

/** The query string for the API and the URL: '' when no criterion is set. */
export function filterQuery(filters: CatalogFilters): string {
  const params = new URLSearchParams()
  if (filters.q) params.set('q', filters.q)
  if (filters.category) params.set('category', filters.category)
  if (filters.available) params.set('available', filters.available)
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** Distinct categories (case-insensitive, first spelling kept), sorted for the category list. */
export function categoriesOf(assets: { category: string }[]): string[] {
  const seen = new Map<string, string>()
  for (const { category } of assets) if (!seen.has(category.toLowerCase())) seen.set(category.toLowerCase(), category)
  return [...seen.values()].sort((a, b) => a.localeCompare(b))
}
