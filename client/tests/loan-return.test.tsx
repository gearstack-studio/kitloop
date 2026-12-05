// FEAT-04 return UI (AC-04R-10). STS TS-04R-12..14, 20, 21 (r2); accessible names include the Asset ID and focus handling (review F-4, F-7 on #108) in docs/sprints/sprint-2/FEAT-04-return.md.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import { formatLocalTimestamp } from '../src/localDateTime'

const asset = { assetId: 'CAM-01', name: 'Camera', category: 'Camera', description: 'Synthetic', available: false }
const activeLoan = { id: 'L1', requestId: 'R1', assetId: 'CAM-01', borrowerId: 'B1', checkoutCustodianId: 'C1',
  checkedOutAt: '2026-11-28T10:00:00Z', dueAt: '2026-12-01T10:00:00Z', returnedAt: null, returnCustodianId: null,
  status: 'ACTIVE', asset: { assetId: 'CAM-01', name: 'Camera' },
  borrower: { id: 'B1', username: 'borrower.demo' }, checkoutCustodian: { id: 'C1', username: 'custodian.demo' } }
const RETURNED_AT = '2026-11-29T05:00:00.000Z'

let role: 'CUSTODIAN' | 'BORROWER'
let mode: 'success' | 'conflict' | 'held' | 'retired' | 'forbidden' | 'missing' | 'expired'
let returned: boolean, posts: number, loanReads: number, catalogReads: number
let release!: () => void
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'test-csrf' } })
}

beforeEach(() => {
  window.history.replaceState(null, '', '/dashboard')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  role = 'CUSTODIAN'; mode = 'success'; returned = false; posts = 0; loanReads = 0; catalogReads = 0
  vi.stubGlobal('fetch', vi.fn(async (input: string, options?: RequestInit) => {
    const path = new URL(input).pathname
    if (path === '/api/auth/me') return json({ id: role === 'CUSTODIAN' ? 'C1' : 'B1', role })
    // FR-15 (#125): custodians also read their inventory list; an empty list keeps this test's scope unchanged.
    if (path === '/api/inventory/assets') return json([])
    if (path === '/api/inventory/summary') return json({ total: 0, available: 0, checkedOut: 0, retired: 0 }) // FR-17
    if (path === '/api/assets') { catalogReads++; return json([{ ...asset, available: returned }]) }
    if (path === '/api/requests/pending' || path === '/api/requests/mine') return json([])
    if (path === '/api/loans/active') { loanReads++; return json(returned ? [] : [activeLoan]) }
    if (path === '/api/loans/mine') return json([{ ...activeLoan, borrower: undefined, checkoutCustodian: undefined }])
    if (path === '/api/loans/L1/return' && options?.method === 'POST') {
      posts++
      expect((options.headers as Record<string, string>)['X-CSRF-Token']).toBe('test-csrf')
      if (options.body !== undefined) expect(JSON.parse(options.body as string)).toEqual({})
      if (mode === 'forbidden') return json({ error: { code: 'FORBIDDEN', message: 'Operation is not permitted' } }, 403)
      if (mode === 'missing') return json({ error: { code: 'NOT_FOUND', message: 'Record not found' } }, 404)
      if (mode === 'expired') return json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } }, 401)
      if (mode === 'conflict') {
        returned = true
        return json({ error: { code: 'LOAN_ALREADY_RETURNED', message: 'This loan was already returned. Refresh the active loans.' } }, 409)
      }
      const complete = () => {
        returned = true
        return json({ ...activeLoan, returnedAt: RETURNED_AT, returnCustodianId: 'C1', status: 'RETURNED',
          returnCustodian: { id: 'C1', username: 'custodian.demo' }, assetState: mode === 'retired' ? 'RETIRED' : 'AVAILABLE' })
      }
      if (mode === 'held') return new Promise<Response>(resolve => { release = () => resolve(complete()) })
      return complete()
    }
    throw new Error(`Unexpected API: ${options?.method ?? 'GET'} ${path}`)
  }))
})

async function startReturn() {
  await userEvent.click(await screen.findByRole('button', { name: 'Return Camera, CAM-01' }))
  await userEvent.click(screen.getByRole('button', { name: 'Confirm return of Camera, CAM-01' }))
}

describe('FEAT-04 custodian return (mocked HTTP)', () => {
  it('TS-04R-12: asks for confirmation, posts with CSRF, reports the return time, and refreshes loans and catalog', async () => {
    render(<App />)
    // First test in the file: allow for the cold first render of the whole dashboard (it failed once at the 1 s default in a
    // full-suite run on 95efa1e and passed on every rerun; see feat07-asset-create-green-client*.log).
    const button = await screen.findByRole('button', { name: 'Return Camera, CAM-01' }, { timeout: 5000 })
    await userEvent.click(button)
    expect(posts).toBe(0)
    const loansBefore = loanReads, catalogBefore = catalogReads
    await userEvent.click(screen.getByRole('button', { name: 'Confirm return of Camera, CAM-01' }))

    const notice = await screen.findByRole('status')
    await vi.waitFor(() => expect(notice.textContent).toContain('Return recorded'))
    expect(notice.textContent).toContain(formatLocalTimestamp(RETURNED_AT))
    // r2: the notice reports the asset state recomputed by the server (assetState), not a guess.
    expect(notice.textContent).toContain('available again')
    expect(posts).toBe(1)
    expect(loanReads).toBeGreaterThan(loansBefore)
    expect(catalogReads).toBeGreaterThan(catalogBefore)
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Return Camera, CAM-01' })).toBeNull())
  })

  it('TS-04R-12 (r2): a return on a retired asset says the asset stays retired', async () => {
    mode = 'retired'; render(<App />)
    await startReturn()
    await vi.waitFor(() => expect(screen.getByRole('status').textContent).toContain('stays retired'))
    expect(screen.getByRole('status').textContent).not.toContain('available again')
  })

  it('TS-04R-20 (r2): keeps the loan when the custodian backs out of the confirmation', async () => {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Return Camera, CAM-01' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep loan' }))
    expect(posts).toBe(0)
    expect(screen.getByRole('button', { name: 'Return Camera, CAM-01' })).toBeTruthy()
  })

  it('TS-04R-20 (review F-4): focus moves to Confirm return, Escape cancels, and focus returns to Return', async () => {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Return Camera, CAM-01' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Confirm return of Camera, CAM-01' }))
    await userEvent.keyboard('{Escape}')
    expect(posts).toBe(0)
    expect(screen.queryByRole('button', { name: 'Confirm return of Camera, CAM-01' })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Return Camera, CAM-01' }))

    await userEvent.click(screen.getByRole('button', { name: 'Return Camera, CAM-01' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep loan' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Return Camera, CAM-01' }))
    expect(posts).toBe(0)
  })

  it('TS-04R-12: disables the return control while the request is in flight (no duplicate returns)', async () => {
    mode = 'held'; render(<App />)
    await startReturn()
    const loans = screen.getByRole('region', { name: 'Active loans' })
    const controls = within(loans).getAllByRole('button').filter(b => /return/i.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))
    expect(controls.length).toBeGreaterThan(0)
    for (const control of controls) expect((control as HTMLButtonElement).disabled).toBe(true)
    expect(posts).toBe(1)
    release()
    await vi.waitFor(() => expect(screen.getByRole('status').textContent).toContain('Return recorded'))
  })

  it('TS-04R-13: a 409 shows the already-returned message and refreshes the active loans', async () => {
    mode = 'conflict'; render(<App />)
    await screen.findByRole('button', { name: 'Return Camera, CAM-01' })
    const before = loanReads, catalogBefore = catalogReads
    await startReturn()
    await screen.findByText(/already returned/i)
    expect(loanReads).toBeGreaterThan(before)
    expect(catalogReads).toBeGreaterThan(catalogBefore)
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Return Camera, CAM-01' })).toBeNull())
    expect(screen.queryByText(/Return recorded/)).toBeNull()
  })

  it('TS-04R-21 (r2): a 403 shows the permission message and keeps the loan listed', async () => {
    mode = 'forbidden'; render(<App />)
    await startReturn()
    await screen.findByText('You do not have permission for this action.')
    expect(screen.getByRole('button', { name: 'Return Camera, CAM-01' })).toBeTruthy()
    expect(screen.queryByText(/Return recorded/)).toBeNull()
  })

  it('TS-04R-21 (r2): a 404 shows the safe server message and keeps the loan listed', async () => {
    mode = 'missing'; render(<App />)
    await startReturn()
    await screen.findByText('Record not found')
    expect(screen.getByRole('button', { name: 'Return Camera, CAM-01' })).toBeTruthy()
    expect(screen.queryByText(/Return recorded/)).toBeNull()
  })

  it('TS-04R-21 (r2): a 401 ends the session with the session-ended notice', async () => {
    mode = 'expired'; render(<App />)
    await startReturn()
    await screen.findByText('Your session has ended. Please sign in again.')
    expect(screen.queryByRole('button', { name: 'Return Camera, CAM-01' })).toBeNull()
  })

  it('TS-04R-14: a borrower sees their loan but no return control', async () => {
    role = 'BORROWER'; render(<App />)
    await screen.findByText('Camera · Active')   // FEAT-05 (AC-05R-8): readable borrower label
    expect(screen.queryByRole('button', { name: /^Return/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Confirm return/ })).toBeNull()
  })
})
