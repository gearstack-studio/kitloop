import { useEffect, useRef, useState } from 'react'
import { borrowEligibility, type QuotaState } from '../borrowEligibility'
import { filterQuery, noFilters, SEARCH_MAX, type CatalogFilters } from '../catalogFilters'
import type { BorrowRequest, RequestStatus } from './Requests'

const SEARCH_DEBOUNCE_MS = 250

/** FR-16 controls. Typing is debounced; the selects apply at once and carry the current text with them. */
function CatalogSearch({ filters, categories, onFilters }: {
  filters: CatalogFilters; categories: string[]; onFilters: (filters: CatalogFilters) => void
}) {
  const [text, setText] = useState(filters.q)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const apply = (next: CatalogFilters) => {
    clearTimeout(timer.current)
    if (filterQuery(next) !== filterQuery(filters)) onFilters(next)
  }
  const categoryValue = categories.find(category => category.toLowerCase() === filters.category.toLowerCase()) ?? filters.category
  const options = categoryValue && !categories.includes(categoryValue) ? [...categories, categoryValue] : categories
  return <div className="catalog-filters" role="search" aria-label="Search and filter equipment">
    <label className="catalog-filter catalog-filter--search">
      <span>Search equipment</span>
      <input type="search" value={text} maxLength={SEARCH_MAX} placeholder="Asset ID or name" autoComplete="off"
        onChange={event => {
          const value = event.target.value
          setText(value)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => apply({ ...filters, q: value.trim() }), SEARCH_DEBOUNCE_MS)
        }} />
    </label>
    <label className="catalog-filter">
      <span>Category</span>
      <select value={categoryValue} onChange={event => apply({ ...filters, q: text.trim(), category: event.target.value })}>
        <option value="">All categories</option>
        {options.map(category => <option key={category} value={category}>{category}</option>)}
      </select>
    </label>
    <label className="catalog-filter">
      <span>Availability</span>
      <select value={filters.available}
        onChange={event => apply({ ...filters, q: text.trim(), available: event.target.value as CatalogFilters['available'] })}>
        <option value="">Any availability</option>
        <option value="true">Available only</option>
        <option value="false">Checked out only</option>
      </select>
    </label>
    {filterQuery(filters) && <button type="button" className="catalog-clear" onClick={() => { setText(''); apply(noFilters) }}>Clear filters</button>}
  </div>
}

export type Asset = { assetId: string; name: string; category: string; description: string; available: boolean }
export type CatalogStatus = 'loading' | 'ready' | 'error'

type CatalogProps = {
  assets: Asset[]
  status: CatalogStatus
  onRetry: () => void
  /** Borrowers see a request control (behaviour owned by FEAT-03); custodians see none. */
  canRequest: boolean
  requests: BorrowRequest[]
  requestStatus: RequestStatus
  busy: boolean
  onRequest: (assetId: string) => void
  /** CR-01 (#82): the borrower's pending-request quota; 'off' keeps the pre-CR-01 behaviour. */
  quota?: QuotaState
  onRetryQuota?: () => void
  /** FR-16: the applied criteria, the category list (from the unfiltered catalog) and the change handler. */
  filters?: CatalogFilters
  categories?: string[]
  onFilters?: (filters: CatalogFilters) => void
  /** FR-16: a newer filtered read is in flight; the cards shown are the previous ones (aria-busy). */
  refreshing?: boolean
}

export default function Catalog({ assets, status, onRetry, canRequest, requests, requestStatus, busy, onRequest, quota = 'off', onRetryQuota,
  filters = noFilters, categories = [], onFilters, refreshing = false }: CatalogProps) {
  const filtered = filterQuery(filters) !== ''
  const quotaLabel = quota === 'reached' ? 'Limit reached' : quota === 'error' ? 'Borrowing limit unavailable' : 'Checking limit'
  return <section className="panel catalog" aria-labelledby="catalog-heading" aria-busy={status === 'loading' || refreshing}>
    <div className="section-heading">
      <h2 id="catalog-heading">Equipment catalog</h2>
      {status === 'ready' && <span className="catalog-count" aria-live="polite">{assets.length} {assets.length === 1 ? 'asset' : 'assets'}{filtered ? ' match' : ''}</span>}
    </div>
    {onFilters && <CatalogSearch filters={filters} categories={categories} onFilters={onFilters} />}
    {status === 'loading' && <p className="empty" role="status">Loading equipment…</p>}
    {status === 'error' && <div className="catalog-error" role="alert">
      <p>Equipment could not be loaded.</p>
      <button type="button" className="catalog-retry" onClick={onRetry}>Retry</button>
    </div>}
    {canRequest && quota === 'error' && <div className="catalog-error" role="alert">
      <p>Borrowing limit could not be loaded.</p>
      <button type="button" className="catalog-retry" onClick={onRetryQuota} disabled={busy}>Retry borrowing limit</button>
    </div>}
    {status === 'ready' && assets.length === 0 && <p className="empty">{filtered ? 'No equipment matches these filters.' : 'No equipment is listed yet.'}</p>}
    {status === 'ready' && assets.length > 0 && <ul className="asset-grid">
      {assets.map(asset => {
        const eligibility = borrowEligibility(asset, requests, quota)
        const pending = requestStatus === 'ready' && eligibility === 'pending'
        const limited = requestStatus === 'ready' && eligibility === 'quota'
        return <li key={asset.assetId}>
            <article className={asset.available ? 'asset-card' : 'asset-card asset-card--unavailable'}>
              <div className="asset-meta">
                <span>{asset.category}</span>
                <span className={asset.available ? 'available' : 'unavailable'}>{asset.available ? 'Available' : 'Checked out'}</span>
              </div>
              <h3>{asset.name}</h3>
              <p>{asset.description}</p>
              <div className="asset-footer">
                <code>{asset.assetId}</code>
                {canRequest && <button
                  type="button"
                  disabled={busy || requestStatus !== 'ready' || eligibility !== 'eligible'}
                  aria-label={pending
                    ? `Request pending: you already have a pending request for ${asset.name}, ${asset.assetId}`
                    : limited
                      ? quota === 'reached'
                        ? `Request limit reached: ${asset.name}, ${asset.assetId} cannot be requested now`
                        : `${quota === 'error' ? 'Borrowing limit unavailable' : 'Checking your borrowing limit'}: ${asset.name}, ${asset.assetId} cannot be requested yet`
                      : asset.available ? `Request to borrow ${asset.name}, ${asset.assetId}` : `${asset.name}, ${asset.assetId} is checked out and cannot be requested`}
                  onClick={() => onRequest(asset.assetId)}
                >{pending ? 'Request pending' : limited ? quotaLabel : 'Request to borrow'}</button>}
              </div>
            </article>
        </li>
      })}
    </ul>}
  </section>
}
