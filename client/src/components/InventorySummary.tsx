/**
 * FEAT-06 inventory summary (FR-17, AC-17-4), contract docs/sprints/sprint-3/sprint-3-contracts.md §4. Custodians only.
 * The counts come from GET /api/inventory/summary and are read again with the inventory list after every action
 * (checkout, return, create, edit, retire). A refresh keeps the current counts on screen until the new ones arrive.
 */
export type InventoryCounts = { total: number; available: number; checkedOut: number; retired: number }
export type InventorySummaryStatus = 'loading' | 'ready' | 'error'

const labels: { key: keyof InventoryCounts; label: string }[] = [
  { key: 'total', label: 'Total' },
  { key: 'available', label: 'Available' },
  { key: 'checkedOut', label: 'Checked out' },
  { key: 'retired', label: 'Retired' },
]

export default function InventorySummary({ counts, status, onRetry }: {
  counts: InventoryCounts | null; status: InventorySummaryStatus; onRetry: () => void
}) {
  return <section className="panel" aria-labelledby="inventory-summary-heading" aria-busy={status === 'loading'}>
    <div className="section-heading"><h2 id="inventory-summary-heading">Inventory summary</h2></div>
    {status === 'loading' && !counts && <p role="status">Loading summary…</p>}
    {status === 'error' && <div role="alert"><p>Inventory summary could not be loaded.</p>
      <button type="button" onClick={onRetry}>Retry summary</button></div>}
    {status !== 'error' && counts && <dl className="inventory-summary">
      {labels.map(({ key, label }) => <div className="inventory-summary-count" key={key}>
        <dt>{label}</dt><dd>{counts[key]}</dd>
      </div>)}
    </dl>}
  </section>
}
