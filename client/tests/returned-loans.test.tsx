// FEAT-05 returned-loan readback UI (FR-11, AC-05R-8 to AC-05R-10). STS TS-05R-08 to TS-05R-11 in
// docs/sprints/sprint-2/FEAT-05-returned-loans.md. Mocked HTTP; the DTOs are exactly what /loans/mine sends (contract §4).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import Loans, { type Loan } from '../src/components/Loans'
import { formatLocalTimestamp } from '../src/localDateTime'

const custodianA = 'ca401000-0000-4000-8000-000000000003'
const custodianB = 'da7e0000-0000-4000-8000-000000000004'
/** A borrower DTO: no person objects, custodian identity only as opaque UUIDs. */
const borrowerLoan = (id: string, name: string, checkedOutAt: string, returnedAt: string | null): Loan => ({
  id, requestId: `req-${id}`, assetId: `AS-${id}`, borrowerId: 'b0b00000-0000-4000-8000-000000000002',
  checkoutCustodianId: custodianA, checkedOutAt, dueAt: '2026-11-25T09:00:00Z', returnedAt,
  returnCustodianId: returnedAt ? custodianB : null, status: returnedAt ? 'RETURNED' : 'ACTIVE',
  asset: { assetId: `AS-${id}`, name },
} as Loan)
// API order is checkedOutAt descending; the returned group must re-order by returnedAt descending.
const camera = borrowerLoan('L1', 'Mirrorless camera', '2026-11-21T09:00:00Z', null)
const tripod = borrowerLoan('L2', 'Carbon tripod', '2026-11-20T09:00:00Z', null)
const lens = borrowerLoan('L3', 'Portrait lens', '2026-11-19T09:00:00Z', '2026-11-19T12:00:00Z')    // returned earlier
const mic = borrowerLoan('L4', 'Field microphone', '2026-11-18T09:00:00Z', '2026-11-22T08:00:00Z') // returned later
const group = (name: RegExp) => screen.getByRole('group', { name })

describe('FEAT-05 borrower My loans: active and returned groups', () => {
  it('TS-05R-08 AC-05R-8 [RED]: two groups with counts, readable labels, return time, newest return first', () => {
    render(<Loans loans={[camera, tripod, lens, mic]} status="ready" onRetry={vi.fn()} custodian={false} />)
    const panel = within(screen.getByRole('region', { name: 'My loans' }))
    const active = within(panel.getByRole('group', { name: 'Active loans (2)' }))
    const returned = within(panel.getByRole('group', { name: 'Returned loans (2)' }))
    expect(active.getByText('Mirrorless camera · Active')).toBeTruthy()
    expect(active.getByText('Carbon tripod · Active')).toBeTruthy()
    expect(active.queryByText(/Returned /)).toBeNull()
    const items = returned.getAllByRole('article')
    expect(items.map(item => item.querySelector('strong')?.textContent)).toEqual(['Field microphone · Returned', 'Portrait lens · Returned'])
    expect(within(items[0]).getByText(`Returned ${formatLocalTimestamp(mic.returnedAt!)}`)).toBeTruthy()
    expect(within(items[1]).getByText(`Returned ${formatLocalTimestamp(lens.returnedAt!)}`)).toBeTruthy()
    for (const item of items) {
      expect(within(item).getByText(/^Checked out /)).toBeTruthy()
      expect(within(item).getByText(/^Due /)).toBeTruthy()
    }
    expect(panel.queryByText(/· (ACTIVE|RETURNED)$/)).toBeNull()
  })

  it('TS-05R-08 AC-05R-8 (review on #112): equal return times are ordered by loan ID, not by API order', () => {
    const sameTime = '2026-11-22T08:00:00Z'
    const later = borrowerLoan('L9', 'Light stand', '2026-11-21T09:00:00Z', sameTime)   // API order: checkedOutAt desc
    const earlier = borrowerLoan('L5', 'Boom arm', '2026-11-20T09:00:00Z', sameTime)
    render(<Loans loans={[later, earlier]} status="ready" onRetry={vi.fn()} custodian={false} />)
    const items = within(screen.getByRole('group', { name: 'Returned loans (2)' })).getAllByRole('article')
    expect(items.map(item => item.querySelector('strong')?.textContent)).toEqual(['Boom arm · Returned', 'Light stand · Returned'])
  })

  it('TS-05R-09 AC-05R-8 [RED]: each empty group shows its own message', () => {
    const view = render(<Loans loans={[]} status="ready" onRetry={vi.fn()} custodian={false} />)
    expect(within(group(/^Active loans \(0\)$/)).getByText('No active loans.')).toBeTruthy()
    expect(within(group(/^Returned loans \(0\)$/)).getByText('No returned loans yet.')).toBeTruthy()
    view.rerender(<Loans loans={[lens]} status="ready" onRetry={vi.fn()} custodian={false} />)
    expect(within(group(/^Active loans \(0\)$/)).getByText('No active loans.')).toBeTruthy()
    expect(within(group(/^Returned loans \(1\)$/)).getByText('Portrait lens · Returned')).toBeTruthy()
    expect(screen.queryByText('No returned loans yet.')).toBeNull()
  })

  it('TS-05R-10 AC-05R-9 [RED grouped view]: no person name and no custodian ID, also in Record IDs', async () => {
    render(<Loans loans={[camera, mic]} status="ready" onRetry={vi.fn()} custodian={false} />)
    const panel = screen.getByRole('region', { name: 'My loans' })
    for (const details of panel.querySelectorAll('details')) details.open = true
    expect(screen.getByRole('group', { name: 'Returned loans (1)' })).toBeTruthy()
    for (const id of [custodianA, custodianB]) expect(panel.textContent).not.toContain(id)
    expect(panel.textContent).not.toMatch(/Checked out by|Borrower:|Returned by|Custodian ID/)
    expect(within(panel).getByText('Loan L4')).toBeTruthy()   // own loan and request IDs stay available
  })

  it('TS-05R-10 AC-05R-9 [PRES]: the custodian Active loans panel is unchanged (enum label, no groups)', () => {
    const asSentToCustodian = { ...camera, borrower: { id: 'b0b00000-0000-4000-8000-000000000002', username: 'bob.borrower' },
      checkoutCustodian: { id: custodianA, username: 'carol.custodian' } }
    render(<Loans loans={[asSentToCustodian]} status="ready" onRetry={vi.fn()} custodian />)
    const panel = within(screen.getByRole('region', { name: 'Active loans' }))
    expect(panel.getByText('Mirrorless camera · ACTIVE')).toBeTruthy()
    expect(panel.getByText('Borrower: bob.borrower')).toBeTruthy()
    expect(panel.queryByRole('group', { name: /loans \(/ })).toBeNull()
    expect(panel.getByText('1 records')).toBeTruthy()
  })
})

describe('FEAT-05 borrower My loans states in the app (mocked HTTP)', () => {
  function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  }
  function mockBorrower(readLoans: () => Promise<Response>) {
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      const path = new URL(input).pathname
      if (path === '/api/auth/me') return json({ id: 'b0b00000-0000-4000-8000-000000000002', role: 'BORROWER', username: 'bob.borrower' })
      if (path === '/api/loans/mine') return readLoans()
      if (path === '/api/assets' || path.startsWith('/api/requests/')) return json([])
      throw new Error(`Unexpected API call: ${path}`)
    }))
  }
  beforeEach(() => window.history.replaceState(null, '', '/dashboard'))
  afterEach(() => vi.unstubAllGlobals())

  it('TS-05R-11 AC-05R-10 [PRES states, RED groups]: an error, then "Retry loans" renders both groups', async () => {
    const readLoans = vi.fn<() => Promise<Response>>()
      .mockResolvedValueOnce(json({ error: { message: 'Failed read' } }, 500))
      .mockResolvedValueOnce(json([camera, lens]))
    mockBorrower(readLoans)
    render(<App />)
    const panel = within(await screen.findByRole('region', { name: 'My loans' }))
    expect((await panel.findByRole('alert')).textContent).toContain('Loans could not be loaded.')
    await userEvent.click(panel.getByRole('button', { name: 'Retry loans' }))
    expect(await panel.findByRole('group', { name: 'Active loans (1)' })).toBeTruthy()
    expect(panel.getByRole('group', { name: 'Returned loans (1)' })).toBeTruthy()
    expect(panel.queryByRole('alert')).toBeNull()
    expect(readLoans).toHaveBeenCalledTimes(2)
  })

  it('TS-05R-11 AC-05R-10 [PRES]: a 401 on the loans read ends the session with the existing notice', async () => {
    mockBorrower(async () => json({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } }, 401))
    render(<App />)
    expect(await screen.findByText('Your session has ended. Please sign in again.')).toBeTruthy()
  })
})
