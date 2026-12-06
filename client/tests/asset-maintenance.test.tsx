// FEAT-07 edit and retire UI (FR-15, AC-15-6). STS TS-15-07 in docs/sprints/sprint-3/sprint-3-contracts.md §2.
// Component tests render Inventory directly; the App tests mock HTTP exactly as the server answers (contract §2, §4).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import Inventory, { type InventoryAsset } from '../src/components/Inventory'

const camera: InventoryAsset = { assetId: 'KL-CAM-001', name: 'Field camera', category: 'Camera', assetState: 'AVAILABLE' }
const tripod: InventoryAsset = { assetId: 'KL-TRI-002', name: 'Carbon tripod', category: 'Support', assetState: 'CHECKED_OUT' }
const lens: InventoryAsset = { assetId: 'KL-LEN-003', name: 'Old lens', category: 'Lens', assetState: 'RETIRED' }
const descriptions = { 'KL-CAM-001': 'Mirrorless body', 'KL-TRI-002': 'Travel tripod' }
const item = (name: string) => screen.getByText(new RegExp(`^${name} · `)).closest('article') as HTMLElement

function renderInventory(overrides: Partial<Parameters<typeof Inventory>[0]> = {}) {
  const props = { assets: [camera, tripod, lens], status: 'ready' as const, onRetry: vi.fn(), descriptions, busy: false,
    onEdit: vi.fn(async () => ({ ok: true as const })), onRetire: vi.fn(), ...overrides }
  render(<Inventory {...props} />)
  return props
}

describe('FR-15 My inventory panel (component)', () => {
  it('TS-15-07 AC-15-6 [RED]: lists each asset with its state; retired assets have no actions; checked-out ones cannot be retired', () => {
    renderInventory()
    const panel = within(screen.getByRole('region', { name: 'My inventory' }))
    expect(panel.getByText('Field camera · Available')).toBeTruthy()
    expect(panel.getByText('Carbon tripod · Checked out')).toBeTruthy()
    expect(panel.getByText('Old lens · Retired')).toBeTruthy()
    expect(within(item('Old lens')).queryByRole('button')).toBeNull()
    expect(within(item('Carbon tripod')).queryByRole('button', { name: /^Retire / })).toBeNull()
    expect(within(item('Carbon tripod')).getByText('Return the loan before retiring.')).toBeTruthy()
    expect(within(item('Field camera')).getByRole('button', { name: 'Retire Field camera, KL-CAM-001' })).toBeTruthy()
  })

  it('TS-15-07 AC-15-6 [RED]: Edit details opens a prefilled form, sends trimmed values, and shows each field error', async () => {
    const onEdit = vi.fn(async () => ({ ok: false as const, fields: { name: 'Enter a name (up to 200 characters)', category: 'Enter a category (up to 100 characters)' } }))
    renderInventory({ onEdit })
    await userEvent.click(screen.getByRole('button', { name: 'Edit details for Field camera, KL-CAM-001' }))
    const form = screen.getByRole('form', { name: 'Edit Field camera, KL-CAM-001' })
    expect((within(form).getByLabelText('Name') as HTMLInputElement).value).toBe('Field camera')
    expect((within(form).getByLabelText('Category') as HTMLInputElement).value).toBe('Camera')
    expect((within(form).getByLabelText('Description') as HTMLTextAreaElement).value).toBe('Mirrorless body')
    await userEvent.clear(within(form).getByLabelText('Name'))
    await userEvent.type(within(form).getByLabelText('Name'), '  Studio camera  ')
    await userEvent.click(within(form).getByRole('button', { name: 'Save changes' }))
    expect(onEdit).toHaveBeenCalledWith(camera, { name: 'Studio camera', category: 'Camera', description: 'Mirrorless body' })
    const name = within(form).getByLabelText('Name')
    expect(name.getAttribute('aria-invalid')).toBe('true')
    expect(within(form).getByText('Enter a name (up to 200 characters)')).toBeTruthy()
    expect(within(form).getByLabelText('Category').getAttribute('aria-invalid')).toBe('true')
  })

  it('TS-15-07 AC-15-6 [RED]: a successful edit closes the form; Cancel closes it without calling onEdit', async () => {
    const props = renderInventory()
    await userEvent.click(screen.getByRole('button', { name: 'Edit details for Field camera, KL-CAM-001' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('form')).toBeNull()
    expect(props.onEdit).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Edit details for Field camera, KL-CAM-001' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await vi.waitFor(() => expect(screen.queryByRole('form')).toBeNull())
  })

  it('TS-15-07 AC-15-6 (PR #132 review observation): the edit form manages focus: Name on open, Escape/Cancel/save restore Edit, error focuses the first invalid field', async () => {
    const onEdit = vi.fn<(asset: InventoryAsset, edit: unknown) => Promise<{ ok: true } | { ok: false; fields: Record<string, string> }>>()
      .mockResolvedValueOnce({ ok: false, fields: { category: 'Enter a category (up to 100 characters)', description: 'Enter a description (up to 1000 characters)' } })
      .mockResolvedValueOnce({ ok: true })
    renderInventory({ onEdit })
    const edit = () => screen.getByRole('button', { name: 'Edit details for Field camera, KL-CAM-001' })
    await userEvent.click(edit())
    expect(document.activeElement).toBe(screen.getByLabelText('Name'))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('form')).toBeNull()
    expect(document.activeElement).toBe(edit())
    await userEvent.click(edit())
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(document.activeElement).toBe(edit())
    await userEvent.click(edit())
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Category')))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await vi.waitFor(() => expect(screen.queryByRole('form')).toBeNull())
    expect(document.activeElement).toBe(edit())
  })

  it('TS-15-07 AC-15-6 [RED]: Retire is two-step: focus moves to confirm; Escape and Keep cancel and restore focus', async () => {
    const props = renderInventory()
    const retire = screen.getByRole('button', { name: 'Retire Field camera, KL-CAM-001' })
    await userEvent.click(retire)
    const confirm = screen.getByRole('button', { name: 'Confirm retirement of Field camera, KL-CAM-001' })
    expect(document.activeElement).toBe(confirm)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('button', { name: /^Confirm retirement/ })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Retire Field camera, KL-CAM-001' }))
    await userEvent.click(screen.getByRole('button', { name: 'Retire Field camera, KL-CAM-001' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep asset' }))
    expect(props.onRetire).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Retire Field camera, KL-CAM-001' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm retirement of Field camera, KL-CAM-001' }))
    expect(props.onRetire).toHaveBeenCalledWith(camera)
  })

  it('TS-15-07 [RED]: loading and error states; Retry calls back', async () => {
    const onRetry = vi.fn()
    const view = render(<Inventory assets={[]} status="loading" onRetry={onRetry} descriptions={{}} busy={false} onEdit={vi.fn()} onRetire={vi.fn()} />)
    expect(screen.getByText('Loading inventory…')).toBeTruthy()
    view.rerender(<Inventory assets={[]} status="error" onRetry={onRetry} descriptions={{}} busy={false} onEdit={vi.fn()} onRetire={vi.fn()} />)
    await userEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Retry inventory' }))
    expect(onRetry).toHaveBeenCalled()
  })
})

// App-level flow with mocked HTTP.
let role: 'CUSTODIAN' | 'BORROWER'
let retired: boolean, edited: boolean, calls: { method: string; path: string; body?: unknown; csrf?: string }[]
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'test-csrf' } })
}
beforeEach(() => {
  window.history.replaceState(null, '', '/dashboard')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  role = 'CUSTODIAN'; retired = false; edited = false; calls = []
  vi.stubGlobal('fetch', vi.fn(async (input: string, options?: RequestInit) => {
    const path = new URL(input).pathname
    const method = options?.method ?? 'GET'
    calls.push({ method, path, body: options?.body ? JSON.parse(options.body as string) : undefined,
      csrf: (options?.headers as Record<string, string> | undefined)?.['X-CSRF-Token'] })
    if (path === '/api/auth/me') return json({ id: role === 'CUSTODIAN' ? 'C1' : 'B1', role })
    if (path === '/api/inventory/summary') return json({ total: 1, available: retired ? 0 : 1, checkedOut: 0, retired: retired ? 1 : 0 }) // FR-17
    if (path === '/api/inventory/assets') return json([{ ...camera, name: edited ? 'Studio camera' : camera.name, assetState: retired ? 'RETIRED' : 'AVAILABLE' }])
    if (path === '/api/assets/KL-CAM-001' && method === 'PATCH') {
      edited = true
      return json({ assetId: 'KL-CAM-001', name: 'Studio camera', category: 'Camera', description: 'Mirrorless body', available: true, retired: false })
    }
    if (path === '/api/assets/KL-CAM-001/retire' && method === 'POST') {
      retired = true
      return json({ assetId: 'KL-CAM-001', name: 'Field camera', category: 'Camera', description: 'Mirrorless body', available: false, retired: true, declinedRequests: 2 })
    }
    if (path === '/api/assets') return json(retired ? [] : [{ assetId: 'KL-CAM-001', name: edited ? 'Studio camera' : 'Field camera', category: 'Camera', description: 'Mirrorless body', available: true }])
    if (path === '/api/requests/pending' || path === '/api/requests/mine') return json([])
    if (path === '/api/loans/active' || path === '/api/loans/mine') return json([])
    throw new Error(`Unexpected API: ${method} ${path}`)
  }))
})

describe('FR-15 edit and retire in the app (mocked HTTP)', () => {
  it('TS-15-07 AC-15-1/6 [RED]: the custodian edits details: PATCH with CSRF and only the edit fields, then the panel refreshes', async () => {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Edit details for Field camera, KL-CAM-001' }))
    const form = screen.getByRole('form', { name: 'Edit Field camera, KL-CAM-001' })
    await userEvent.clear(within(form).getByLabelText('Name'))
    await userEvent.type(within(form).getByLabelText('Name'), 'Studio camera')
    await userEvent.click(within(form).getByRole('button', { name: 'Save changes' }))
    await vi.waitFor(() => expect(screen.getByRole('status').textContent).toContain('Saved KL-CAM-001 Studio camera'))
    const sent = calls.find(call => call.method === 'PATCH')!
    expect(sent).toMatchObject({ path: '/api/assets/KL-CAM-001', csrf: 'test-csrf',
      body: { name: 'Studio camera', category: 'Camera', description: 'Mirrorless body' } })
    expect(await within(screen.getByRole('region', { name: 'My inventory' })).findByText('Studio camera · Available')).toBeTruthy()
  })

  it('TS-15-07 AC-15-2/6 [RED]: the custodian retires: POST with CSRF and no fields; notice reports declined requests; it leaves the catalog', async () => {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Retire Field camera, KL-CAM-001' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm retirement of Field camera, KL-CAM-001' }))
    await vi.waitFor(() => expect(screen.getByRole('status').textContent)
      .toBe('Retired KL-CAM-001 Field camera. It is no longer borrowable; 2 pending requests were declined.'))
    expect(calls.find(call => call.method === 'POST' && call.path.endsWith('/retire'))).toMatchObject({ csrf: 'test-csrf', body: {} })
    const panel = within(screen.getByRole('region', { name: 'My inventory' }))
    expect(await panel.findByText('Field camera · Retired')).toBeTruthy()
    await vi.waitFor(() => expect(within(screen.getByRole('region', { name: 'Equipment catalog' })).queryByText('Field camera')).toBeNull())
  })

  it('TS-15-07 AC-15-6 [RED]: borrowers see no inventory panel and never call the inventory or maintenance APIs', async () => {
    role = 'BORROWER'
    render(<App />)
    expect(await screen.findByRole('region', { name: 'Equipment catalog' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'My inventory' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^(Edit details|Retire) / })).toBeNull()
    expect(calls.some(call => call.path.startsWith('/api/inventory') || call.method === 'PATCH' || call.path.endsWith('/retire'))).toBe(false)
  })
})
