import { useState, type FormEvent } from 'react'

/** FEAT-07 asset creation (FR-14, AC-14-8), contract docs/sprints/sprint-3/FEAT-07-asset-create.md section 3.4. */
export type AssetDraft = { assetId: string; name: string; category: string; description: string }
export type AssetCreateResult = { ok: true } | { ok: false; fields: Partial<Record<keyof AssetDraft, string>> }

const empty: AssetDraft = { assetId: '', name: '', category: '', description: '' }
const inputs: { key: keyof AssetDraft; label: string; max: number; hint?: string }[] = [
  { key: 'assetId', label: 'Asset ID', max: 40, hint: '3–40 capital letters, digits and single hyphens, for example KL-CAM-003.' },
  { key: 'name', label: 'Name', max: 200 },
  { key: 'category', label: 'Category', max: 100 },
  { key: 'description', label: 'Description', max: 1000 },
]

// Client checks are hints only (required, maxLength); the server validates every field and reports each one.
export default function AssetCreate({ busy, onCreate }: { busy: boolean; onCreate: (draft: AssetDraft) => Promise<AssetCreateResult> }) {
  const [draft, setDraft] = useState<AssetDraft>(empty)
  const [fields, setFields] = useState<Partial<Record<keyof AssetDraft, string>>>({})

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const trimmed = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim()])) as AssetDraft
    setFields({})
    const result = await onCreate(trimmed)
    if ('fields' in result) setFields(result.fields)
    else setDraft(empty)
  }

  return <section className="panel" aria-labelledby="asset-create-heading">
    <div className="section-heading"><h2 id="asset-create-heading">Add equipment</h2></div>
    <form className="asset-create-form" aria-label="Add equipment" onSubmit={submit} noValidate>
      {inputs.map(({ key, label, max, hint }) => {
        const id = `asset-create-${key}`
        const describedBy = [hint && `${id}-hint`, fields[key] && `${id}-error`].filter(Boolean).join(' ') || undefined
        const common = {
          id, value: draft[key], maxLength: max, required: true, disabled: busy,
          'aria-invalid': fields[key] ? true : undefined, 'aria-describedby': describedBy,
          onChange: (event: { target: { value: string } }) => setDraft(current => ({ ...current, [key]: event.target.value })),
        }
        return <div className="asset-create-field" key={key}>
          <label htmlFor={id}>{label}</label>
          {key === 'description' ? <textarea rows={3} {...common} /> : <input type="text" autoComplete="off" {...common} />}
          {hint && <small id={`${id}-hint`} className="checkout-help">{hint}</small>}
          {fields[key] && <small id={`${id}-error`} className="field-error">{fields[key]}</small>}
        </div>
      })}
      <button type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add equipment'}</button>
    </form>
  </section>
}
