import { useEffect, useRef, useState, type FormEvent } from 'react'

/**
 * FEAT-07 edit and retire (FR-15, AC-15-6), contract docs/sprints/sprint-3/sprint-3-contracts.md §2. Lists the custodian's
 * assigned assets from GET /api/inventory/assets (§4), retired ones included. Client checks are hints only; the server
 * validates every field, enforces scope (BR-05) and refuses to retire an asset on loan.
 */
export type InventoryAsset = { assetId: string; name: string; category: string; assetState: 'AVAILABLE' | 'CHECKED_OUT' | 'RETIRED' }
export type InventoryStatus = 'loading' | 'ready' | 'error'
export type AssetEdit = { name: string; category: string; description: string }
export type AssetEditResult = { ok: true } | { ok: false; fields: Partial<Record<keyof AssetEdit, string>> }

const stateLabels: Record<InventoryAsset['assetState'], string> = { AVAILABLE: 'Available', CHECKED_OUT: 'Checked out', RETIRED: 'Retired' }
const inputs: { key: keyof AssetEdit; label: string; max: number }[] = [
  { key: 'name', label: 'Name', max: 200 },
  { key: 'category', label: 'Category', max: 100 },
  { key: 'description', label: 'Description', max: 1000 },
]
const labelOf = (asset: InventoryAsset) => `${asset.name}, ${asset.assetId}`

function EditAsset({ asset, description, busy, onEdit, onClose }: {
  asset: InventoryAsset; description: string; busy: boolean
  onEdit: (asset: InventoryAsset, edit: AssetEdit) => Promise<AssetEditResult>; onClose: () => void
}) {
  const [draft, setDraft] = useState<AssetEdit>({ name: asset.name, category: asset.category, description })
  const [fields, setFields] = useState<Partial<Record<keyof AssetEdit, string>>>({})
  const form = useRef<HTMLFormElement>(null)
  // PR #132 review: focus Name when the form opens, and the first invalid field after a rejected save.
  useEffect(() => { form.current?.querySelector<HTMLInputElement>('input')?.focus() }, [])
  useEffect(() => {
    const first = inputs.find(({ key }) => fields[key])
    if (first) (form.current?.elements.namedItem(first.key) as HTMLElement | null)?.focus()
  }, [fields])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setFields({})
    const result = await onEdit(asset, { name: draft.name.trim(), category: draft.category.trim(), description: draft.description.trim() })
    if ('fields' in result) setFields(result.fields)
    else onClose()
  }
  return <form ref={form} className="asset-create-form" aria-label={`Edit ${labelOf(asset)}`} onSubmit={submit} noValidate
    onKeyDown={event => { if (event.key === 'Escape' && !busy) { event.preventDefault(); onClose() } }}>
    {inputs.map(({ key, label, max }) => {
      const id = `asset-edit-${asset.assetId}-${key}`
      const common = {
        id, name: key, value: draft[key], maxLength: max, required: true, disabled: busy,
        'aria-invalid': fields[key] ? true : undefined, 'aria-describedby': fields[key] ? `${id}-error` : undefined,
        onChange: (event: { target: { value: string } }) => setDraft(current => ({ ...current, [key]: event.target.value })),
      }
      return <div className="asset-create-field" key={key}>
        <label htmlFor={id}>{label}</label>
        {key === 'description' ? <textarea rows={3} {...common} /> : <input type="text" autoComplete="off" {...common} />}
        {fields[key] && <small id={`${id}-error`} className="field-error">{fields[key]}</small>}
      </div>
    })}
    <div className="request-actions">
      <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
    </div>
  </form>
}

/** Two-step retire, with the FEAT-04 F-4 focus handling and Asset-ID-qualified names (F-7). */
function RetireAsset({ asset, busy, onRetire }: { asset: InventoryAsset; busy: boolean; onRetire: (asset: InventoryAsset) => void }) {
  const [confirming, setConfirming] = useState(false)
  const retireButton = useRef<HTMLButtonElement>(null)
  const confirmButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  useEffect(() => {
    if (confirming) confirmButton.current?.focus()
    else if (restoreFocus.current) { restoreFocus.current = false; retireButton.current?.focus() }
  }, [confirming])
  const cancel = () => { restoreFocus.current = true; setConfirming(false) }
  if (!confirming) {
    return <button type="button" ref={retireButton} disabled={busy} aria-label={`Retire ${labelOf(asset)}`} onClick={() => setConfirming(true)}>Retire</button>
  }
  return <div className="request-actions" role="group" aria-label={`Retire confirmation for ${labelOf(asset)}`}
    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); cancel() } }}>
    <small>Retire {asset.name} ({asset.assetId})? It leaves the catalog, and its pending requests are declined.</small>
    <button type="button" ref={confirmButton} disabled={busy} aria-label={`Confirm retirement of ${labelOf(asset)}`}
      onClick={() => { if (!busy) { setConfirming(false); onRetire(asset) } }}>Confirm retirement</button>
    <button type="button" disabled={busy} onClick={cancel}>Keep asset</button>
  </div>
}

export default function Inventory({ assets, status, onRetry, descriptions, busy, onEdit, onRetire }: {
  assets: InventoryAsset[]; status: InventoryStatus; onRetry: () => void; descriptions: Record<string, string>; busy: boolean
  onEdit: (asset: InventoryAsset, edit: AssetEdit) => Promise<AssetEditResult>; onRetire: (asset: InventoryAsset) => void
}) {
  const [editing, setEditing] = useState<string | null>(null)
  // PR #132 review: closing the edit form (Escape, Cancel or a successful save) returns focus to its Edit button.
  const editButtons = useRef<Record<string, HTMLButtonElement | null>>({})
  const restoreFocus = useRef<string | null>(null)
  useEffect(() => {
    if (editing === null && restoreFocus.current) { editButtons.current[restoreFocus.current]?.focus(); restoreFocus.current = null }
  }, [editing])
  const close = (assetId: string) => { restoreFocus.current = assetId; setEditing(null) }
  return <section className="panel" aria-labelledby="inventory-heading" aria-busy={status === 'loading'}>
    <div className="section-heading"><h2 id="inventory-heading">My inventory</h2>
      {status === 'ready' && <span>{assets.length} assets</span>}</div>
    {status === 'loading' && <p role="status">Loading inventory…</p>}
    {status === 'error' && <div role="alert"><p>Inventory could not be loaded.</p><button type="button" onClick={onRetry}>Retry inventory</button></div>}
    {status === 'ready' && (assets.length === 0 ? <p className="empty">No assets are assigned to you yet.</p> :
      <div className="record-list">{assets.map(asset => <article className="record" key={asset.assetId}>
        <div><strong>{asset.name} · {stateLabels[asset.assetState]}</strong>
          <small>{asset.assetId} · {asset.category}</small>
          {asset.assetState === 'CHECKED_OUT' && <small>Return the loan before retiring.</small>}
          {asset.assetState === 'RETIRED' && <small>Retired assets are not borrowable and cannot be edited here.</small>}
        </div>
        {asset.assetState !== 'RETIRED' && (editing === asset.assetId
          ? <EditAsset asset={asset} description={descriptions[asset.assetId] ?? ''} busy={busy} onEdit={onEdit} onClose={() => close(asset.assetId)} />
          : <div className="request-actions">
            <button type="button" ref={element => { editButtons.current[asset.assetId] = element }} disabled={busy} aria-label={`Edit details for ${labelOf(asset)}`} onClick={() => setEditing(asset.assetId)}>Edit details</button>
            {asset.assetState === 'AVAILABLE' && <RetireAsset asset={asset} busy={busy} onRetire={onRetire} />}
          </div>)}
      </article>)}</div>)}
  </section>
}
