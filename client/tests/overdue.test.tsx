// FEAT-05 overdue UI (FR-13, BR-12). STS TS-13-04 in docs/sprints/sprint-3/sprint-3-contracts.md §1.
// The server derives `overdue`; the client only renders it (text badge, not colour only) and orders the custodian list.
import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import Loans, { type Loan } from '../src/components/Loans'
import { formatLocalTimestamp } from '../src/localDateTime'

const loan = (id: string, name: string, opts: { checkedOutAt: string; dueAt: string; returnedAt?: string; overdue: boolean }): Loan => ({
  id, requestId: `req-${id}`, assetId: `AS-${id}`, borrowerId: 'b0b00000-0000-4000-8000-000000000002',
  checkoutCustodianId: 'ca401000-0000-4000-8000-000000000003', checkedOutAt: opts.checkedOutAt, dueAt: opts.dueAt,
  returnedAt: opts.returnedAt ?? null, returnCustodianId: opts.returnedAt ? 'ca401000-0000-4000-8000-000000000003' : null,
  status: opts.returnedAt ? 'RETURNED' : 'ACTIVE', overdue: opts.overdue,
  asset: { assetId: `AS-${id}`, name },
} as Loan)

const overdueCamera = loan('L1', 'Mirrorless camera', { checkedOutAt: '2026-11-20T09:00:00Z', dueAt: '2026-11-25T09:00:00Z', overdue: true })
const activeTripod = loan('L2', 'Carbon tripod', { checkedOutAt: '2026-11-30T09:00:00Z', dueAt: '2026-12-20T09:00:00Z', overdue: false })
const returnedLateLens = loan('L3', 'Portrait lens', { checkedOutAt: '2026-11-10T09:00:00Z', dueAt: '2026-11-12T09:00:00Z',
  returnedAt: '2026-11-15T09:00:00Z', overdue: false })
const recordFor = (name: string) => screen.getByText(new RegExp(`^${name} · `)).closest('article') as HTMLElement

describe('FEAT-05 overdue badge and due date', () => {
  it('TS-13-04 AC-13-3 [RED]: borrower sees "Overdue" on the overdue active loan only, and the due date on each', () => {
    render(<Loans loans={[activeTripod, overdueCamera, returnedLateLens]} status="ready" onRetry={vi.fn()} custodian={false} />)
    expect(within(recordFor('Mirrorless camera')).getByText('Overdue')).toBeTruthy()
    expect(within(recordFor('Carbon tripod')).queryByText('Overdue')).toBeNull()
    expect(within(recordFor('Portrait lens')).queryByText('Overdue')).toBeNull()
    for (const item of [overdueCamera, activeTripod, returnedLateLens]) {
      expect(within(recordFor(item.asset!.name)).getByText(`Due ${formatLocalTimestamp(item.dueAt)}`)).toBeTruthy()
    }
  })

  it('TS-13-04 AC-13-3 [RED]: the custodian list shows the badge and puts overdue loans first, then dueAt ascending', () => {
    const overdueLater = loan('L4', 'Field microphone', { checkedOutAt: '2026-11-22T09:00:00Z', dueAt: '2026-11-28T09:00:00Z', overdue: true })
    const activeSooner = loan('L5', 'Light stand', { checkedOutAt: '2026-12-01T09:00:00Z', dueAt: '2026-12-10T09:00:00Z', overdue: false })
    // API order is checkedOutAt descending.
    render(<Loans loans={[activeSooner, activeTripod, overdueLater, overdueCamera]} status="ready" onRetry={vi.fn()} custodian />)
    const items = within(screen.getByRole('region', { name: 'Active loans' })).getAllByRole('article')
    expect(items.map(item => item.querySelector('strong')?.textContent?.split(' · ')[0]))
      .toEqual(['Mirrorless camera', 'Field microphone', 'Light stand', 'Carbon tripod'])
    expect(within(items[0]).getByText('Overdue')).toBeTruthy()
    expect(within(items[1]).getByText('Overdue')).toBeTruthy()
    expect(within(items[2]).queryByText('Overdue')).toBeNull()
    expect(within(items[3]).queryByText('Overdue')).toBeNull()
  })

  it('TS-13-04 AC-13-3 [RED]: a loan without the flag (older API) shows no badge and keeps rendering', () => {
    const legacy = { ...activeTripod, overdue: undefined } as unknown as Loan
    render(<Loans loans={[legacy]} status="ready" onRetry={vi.fn()} custodian />)
    expect(within(recordFor('Carbon tripod')).queryByText('Overdue')).toBeNull()
  })
})
