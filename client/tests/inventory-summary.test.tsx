// FEAT-06 custodian inventory summary UI (FR-17, AC-17-4). STS TS-17-04 in docs/sprints/sprint-3/sprint-3-contracts.md §4.
// The App is rendered with mocked HTTP that answers exactly as GET /api/inventory/summary does (contract §4).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'

type Summary = { total: number; available: number; checkedOut: number; retired: number }
let role: 'CUSTODIAN' | 'BORROWER'
let retired: boolean, failSummary: boolean, calls: { method: string; path: string }[]
/** When set, GET /api/inventory/summary waits for this promise before answering (a refresh still in flight). */
let summaryGate: Promise<void> | null
const camera = { assetId: 'KL-CAM-001', name: 'Field camera', category: 'Camera' }
const tripod = { assetId: 'KL-TRI-002', name: 'Carbon tripod', category: 'Support' }

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'test-csrf' } })
}
const summaryNow = (): Summary => ({ total: 2, available: retired ? 0 : 1, checkedOut: 1, retired: retired ? 1 : 0 })

beforeEach(() => {
  window.history.replaceState(null, '', '/dashboard')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  role = 'CUSTODIAN'; retired = false; failSummary = false; calls = []; summaryGate = null
  vi.stubGlobal('fetch', vi.fn(async (input: string, options?: RequestInit) => {
    const path = new URL(input).pathname
    const method = options?.method ?? 'GET'
    calls.push({ method, path })
    if (path === '/api/auth/me') return json({ id: role === 'CUSTODIAN' ? 'C1' : 'B1', role })
    if (path === '/api/inventory/summary') {
      if (summaryGate) await summaryGate
      return failSummary ? json({ error: { code: 'INTERNAL_ERROR', message: 'Unavailable' } }, 500) : json(summaryNow())
    }
    if (path === '/api/inventory/assets') {
      return json([{ ...camera, assetState: retired ? 'RETIRED' : 'AVAILABLE' }, { ...tripod, assetState: 'CHECKED_OUT' }])
    }
    if (path === '/api/assets/KL-CAM-001/retire' && method === 'POST') {
      retired = true
      return json({ ...camera, description: 'Mirrorless body', available: false, retired: true, declinedRequests: 0 })
    }
    if (path === '/api/assets') {
      return json([...(retired ? [] : [{ ...camera, description: 'Mirrorless body', available: true }]),
        { ...tripod, description: 'Travel tripod', available: false }])
    }
    if (path === '/api/requests/pending' || path === '/api/requests/mine') return json([])
    if (path === '/api/loans/active' || path === '/api/loans/mine') return json([])
    throw new Error(`Unexpected API: ${method} ${path}`)
  }))
})

const panel = () => screen.getByRole('region', { name: 'Inventory summary' })
/** The four labelled counts, read as label → value. */
function shownCounts() {
  const counts: Record<string, string> = {}
  for (const term of within(panel()).getAllByRole('term')) counts[term.textContent ?? ''] = term.nextElementSibling?.textContent ?? ''
  return counts
}

describe('FR-17 Inventory summary panel (mocked HTTP)', () => {
  it('TS-17-04 AC-17-4 [RED]: the custodian sees the four labelled counts from GET /api/inventory/summary', async () => {
    render(<App />)
    await vi.waitFor(() => expect(shownCounts()).toEqual({ Total: '2', Available: '1', 'Checked out': '1', Retired: '0' }))
    expect(calls.some(call => call.path === '/api/inventory/summary')).toBe(true)
  })

  it('TS-17-04 AC-17-3/4 [RED]: after an action (retire) the summary is read again and the counts move', async () => {
    render(<App />)
    await vi.waitFor(() => expect(shownCounts()).toMatchObject({ Available: '1', Retired: '0' }))
    const reads = calls.filter(call => call.path === '/api/inventory/summary').length
    await userEvent.click(await screen.findByRole('button', { name: 'Retire Field camera, KL-CAM-001' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm retirement of Field camera, KL-CAM-001' }))
    await vi.waitFor(() => expect(shownCounts()).toEqual({ Total: '2', Available: '0', 'Checked out': '1', Retired: '1' }))
    expect(calls.filter(call => call.path === '/api/inventory/summary').length).toBeGreaterThan(reads)
  })

  it('TS-17-04 AC-17-4 (PR #137 review F-02): during a refresh the current counts stay on screen and the panel is busy', async () => {
    render(<App />)
    await vi.waitFor(() => expect(shownCounts()).toEqual({ Total: '2', Available: '1', 'Checked out': '1', Retired: '0' }))
    expect(panel().getAttribute('aria-busy')).toBe('false')
    let release = () => {}
    summaryGate = new Promise<void>(resolve => { release = resolve })
    const reads = calls.filter(call => call.path === '/api/inventory/summary').length
    await userEvent.click(await screen.findByRole('button', { name: 'Retire Field camera, KL-CAM-001' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm retirement of Field camera, KL-CAM-001' }))
    await vi.waitFor(() => expect(calls.filter(call => call.path === '/api/inventory/summary').length).toBeGreaterThan(reads))
    await vi.waitFor(() => expect(panel().getAttribute('aria-busy')).toBe('true'))
    expect(shownCounts()).toEqual({ Total: '2', Available: '1', 'Checked out': '1', Retired: '0' })
    expect(within(panel()).queryByText('Loading summary…')).toBeNull()
    release()
    await vi.waitFor(() => expect(shownCounts()).toEqual({ Total: '2', Available: '0', 'Checked out': '1', Retired: '1' }))
    expect(panel().getAttribute('aria-busy')).toBe('false')
  })

  it('TS-17-04 AC-17-4 [RED]: a failed read shows an alert with a retry that loads the counts', async () => {
    failSummary = true
    render(<App />)
    const alert = await within(await screen.findByRole('region', { name: 'Inventory summary' })).findByRole('alert')
    expect(alert.textContent).toContain('Inventory summary could not be loaded.')
    failSummary = false
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry summary' }))
    await vi.waitFor(() => expect(shownCounts()).toEqual({ Total: '2', Available: '1', 'Checked out': '1', Retired: '0' }))
  })

  it('TS-17-04 AC-17-4 [RED]: borrowers see no summary panel and never call the summary API', async () => {
    role = 'BORROWER'
    render(<App />)
    expect(await screen.findByRole('region', { name: 'Equipment catalog' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Inventory summary' })).toBeNull()
    expect(calls.some(call => call.path === '/api/inventory/summary')).toBe(false)
  })
})
