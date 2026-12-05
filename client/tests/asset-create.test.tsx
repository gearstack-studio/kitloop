// FEAT-07 asset creation UI (FR-14, AC-14-8). STS TS-14-11..13 in docs/sprints/sprint-3/FEAT-07-asset-create.md.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'

type Mode = 'success' | 'invalid' | 'taken' | 'held' | 'forbidden' | 'expired'
let role: 'CUSTODIAN' | 'BORROWER'
let mode: Mode
let created: boolean, catalogReads: number, bodies: unknown[]
let release!: () => void
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'test-csrf' } })
}
const newAsset = { assetId: 'KL-CAM-003', name: 'Field camera', category: 'Camera', description: 'Mirrorless body', available: true }

beforeEach(() => {
  window.history.replaceState(null, '', '/dashboard')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  role = 'CUSTODIAN'; mode = 'success'; created = false; catalogReads = 0; bodies = []
  vi.stubGlobal('fetch', vi.fn(async (input: string, options?: RequestInit) => {
    const path = new URL(input).pathname
    if (path === '/api/auth/me') return json({ id: role === 'CUSTODIAN' ? 'C1' : 'B1', role })
    // FR-15 (#125): custodians also read their inventory list; an empty list keeps this test's scope unchanged.
    if (path === '/api/inventory/assets') return json([])
    if (path === '/api/inventory/summary') return json({ total: 0, available: 0, checkedOut: 0, retired: 0 }) // FR-17
    if (path === '/api/assets' && options?.method === 'POST') {
      expect((options.headers as Record<string, string>)['X-CSRF-Token']).toBe('test-csrf')
      bodies.push(JSON.parse(options.body as string))
      if (mode === 'forbidden') return json({ error: { code: 'FORBIDDEN', message: 'Operation is not permitted' } }, 403)
      if (mode === 'expired') return json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } }, 401)
      if (mode === 'invalid') {
        return json({ error: { code: 'VALIDATION_ERROR', message: 'Check the highlighted fields',
          fields: { assetId: 'Use 3–40 capital letters, digits and single hyphens, for example KL-CAM-003', description: 'Enter a description (up to 1000 characters)' } } }, 400)
      }
      if (mode === 'taken') {
        return json({ error: { code: 'ASSET_ID_TAKEN', message: 'This Asset ID already exists', fields: { assetId: 'This Asset ID already exists' } } }, 409)
      }
      const done = () => { created = true; return json(newAsset, 201) }
      if (mode === 'held') return new Promise<Response>(resolve => { release = () => resolve(done()) })
      return done()
    }
    if (path === '/api/assets') { catalogReads++; return json(created ? [newAsset] : []) }
    if (path === '/api/requests/pending' || path === '/api/requests/mine') return json([])
    if (path === '/api/loans/active' || path === '/api/loans/mine') return json([])
    throw new Error(`Unexpected API: ${options?.method ?? 'GET'} ${path}`)
  }))
})

async function fillForm(values: Partial<Record<'Asset ID' | 'Name' | 'Category' | 'Description', string>> = {}) {
  const form = await screen.findByRole('form', { name: 'Add equipment' })
  const all = { 'Asset ID': ' KL-CAM-003 ', Name: 'Field camera ', Category: ' Camera', Description: 'Mirrorless body', ...values }
  for (const [label, value] of Object.entries(all)) {
    const input = within(form).getByLabelText(label)
    await userEvent.clear(input)
    if (value) await userEvent.type(input, value)
  }
  return form
}

describe('FEAT-07 add equipment (mocked HTTP)', () => {
  it('TS-14-11: posts exactly the four trimmed fields with CSRF, then notifies, clears the form and refreshes the catalog', async () => {
    render(<App />)
    const form = await fillForm()
    const before = catalogReads
    await userEvent.click(within(form).getByRole('button', { name: 'Add equipment' }))

    await vi.waitFor(() => expect(screen.getByRole('status').textContent).toContain('Added KL-CAM-003 Field camera'))
    expect(bodies).toEqual([{ assetId: 'KL-CAM-003', name: 'Field camera', category: 'Camera', description: 'Mirrorless body' }])
    expect(catalogReads).toBeGreaterThan(before)
    expect((within(form).getByLabelText('Asset ID') as HTMLInputElement).value).toBe('')
    expect((within(form).getByLabelText('Description') as HTMLTextAreaElement).value).toBe('')
    expect(await screen.findByText('Field camera')).toBeTruthy()
  })

  it('TS-14-11: disables the form controls while the create is in flight', async () => {
    mode = 'held'; render(<App />)
    const form = await fillForm()
    await userEvent.click(within(form).getByRole('button', { name: 'Add equipment' }))
    for (const label of ['Asset ID', 'Name', 'Category', 'Description']) {
      expect((within(form).getByLabelText(label) as HTMLInputElement).disabled).toBe(true)
    }
    expect((within(form).getByRole('button', { name: /Add equipment|Adding/ }) as HTMLButtonElement).disabled).toBe(true)
    expect(bodies).toHaveLength(1)
    release()
    await vi.waitFor(() => expect(screen.getByRole('status').textContent).toContain('Added KL-CAM-003'))
  })

  it('TS-14-12: a 400 shows each field message under its input and keeps the typed values', async () => {
    mode = 'invalid'; render(<App />)
    const form = await fillForm({ 'Asset ID': 'kl cam' })
    await userEvent.click(within(form).getByRole('button', { name: 'Add equipment' }))

    const assetIdInput = within(form).getByLabelText('Asset ID')
    await vi.waitFor(() => expect(assetIdInput.getAttribute('aria-invalid')).toBe('true'))
    const described = document.getElementById(assetIdInput.getAttribute('aria-describedby')!.split(' ').find(id => id.endsWith('-error'))!)
    expect(described?.textContent).toContain('Use 3–40 capital letters')
    const description = within(form).getByLabelText('Description')
    expect(description.getAttribute('aria-invalid')).toBe('true')
    expect((assetIdInput as HTMLInputElement).value).toBe('kl cam')
    expect(within(form).getByLabelText('Name').getAttribute('aria-invalid')).not.toBe('true')
  })

  it('TS-14-12: a 409 shows the duplicate message under Asset ID and keeps the values', async () => {
    mode = 'taken'; render(<App />)
    const form = await fillForm()
    await userEvent.click(within(form).getByRole('button', { name: 'Add equipment' }))
    const assetIdInput = within(form).getByLabelText('Asset ID')
    await vi.waitFor(() => expect(assetIdInput.getAttribute('aria-invalid')).toBe('true'))
    expect(within(form).getByText('This Asset ID already exists')).toBeTruthy()
    expect((within(form).getByLabelText('Name') as HTMLInputElement).value).toBe('Field camera ')
  })

  it('TS-14-12 (review F-06): a 403 shows the permission message and keeps the values', async () => {
    mode = 'forbidden'; render(<App />)
    const form = await fillForm()
    await userEvent.click(within(form).getByRole('button', { name: 'Add equipment' }))
    await screen.findByText('You do not have permission for this action.')
    expect((within(form).getByLabelText('Name') as HTMLInputElement).value).toBe('Field camera ')
    expect(screen.queryByText(/^Added /)).toBeNull()
  })

  it('TS-14-12 (review F-06): a 401 ends the session with the session-ended notice', async () => {
    mode = 'expired'; render(<App />)
    const form = await fillForm()
    await userEvent.click(within(form).getByRole('button', { name: 'Add equipment' }))
    await screen.findByText('Your session has ended. Please sign in again.')
    expect(screen.queryByRole('form', { name: 'Add equipment' })).toBeNull()
  })

  it('TS-14-13: a borrower sees no Add equipment form', async () => {
    role = 'BORROWER'; render(<App />)
    await screen.findByRole('heading', { name: /Find your next tool/ })
    expect(screen.queryByRole('form', { name: 'Add equipment' })).toBeNull()
  })
})
