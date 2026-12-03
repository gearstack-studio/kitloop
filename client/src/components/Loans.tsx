import { useEffect, useRef, useState, type ReactNode } from 'react'
import { formatLocalTimestamp } from '../localDateTime'
import RecordIds from './RecordIds'
import { personName, type PersonName } from '../personName'

export type Loan = {
  id: string; assetId: string; borrowerId: string; requestId: string; checkoutCustodianId: string
  checkedOutAt: string; dueAt: string; returnedAt: string | null; status: 'ACTIVE' | 'RETURNED'
  // FR-13 (BR-12): derived by the server at read time; checkout and return responses carry it too (always false there).
  // Optional so a response from an older API still renders.
  overdue?: boolean
  // FEAT-05 (contract §4): opaque UUID only, never displayed to borrowers; null while the loan is active.
  returnCustodianId?: string | null
  // UAT-E03 (#63): readable names from the loan views; borrower and checkoutCustodian are sent to custodians only.
  // Optional so an older API or a checkout response still renders.
  asset?: { assetId: string; name: string }
  borrower?: PersonName
  checkoutCustodian?: PersonName
  returnCustodian?: PersonName | null
}

export type LoanStatus = 'loading' | 'ready' | 'error'

/** One loan record. The custodian view keeps the enum label; the borrower view uses a readable one (FEAT-05 AC-05R-8). */
function LoanRecord({ loan, custodian, action }: { loan: Loan; custodian: boolean; action?: ReactNode }) {
  // FEAT-05: returnedAt is the source of truth for the borrower label (contract §5).
  const label = custodian ? loan.status : loan.returnedAt ? 'Returned' : 'Active'
  return <article className="record">
    <div><strong>{loan.asset?.name ?? loan.assetId} · {label}</strong>
      {/* FR-13 (AC-13-3): a text badge, not colour alone; never on a returned loan. */}
      {loan.overdue === true && !loan.returnedAt && <span className="status-badge status-badge--overdue">Overdue</span>}
      {loan.asset?.name && <small>{loan.assetId}</small>}
      {/* Person names are custodian-only (FR-08/FR-12, BR-05). Borrowers get their own loan's equipment and times (FR-11). */}
      {custodian && <small>Borrower: {personName(loan.borrower)}</small>}
      {custodian && <small>Checked out by: {personName(loan.checkoutCustodian)}</small>}
      <small>Checked out {formatLocalTimestamp(loan.checkedOutAt)}</small>
      <small>Due {formatLocalTimestamp(loan.dueAt)}</small>
      {loan.returnedAt && <small>Returned {formatLocalTimestamp(loan.returnedAt)}</small>}
      <RecordIds>
        <small>Loan {loan.id}</small><small>Request {loan.requestId}</small>
        {custodian && <small>Borrower ID {loan.borrowerId}</small>}
        {custodian && <small>Custodian ID {loan.checkoutCustodianId}</small>}
      </RecordIds>
    </div>
    {action}
  </article>
}

/** FEAT-05 (FR-11, AC-05R-8): the borrower's loans split into active and returned groups, each with its own empty message. */
function BorrowerLoanGroups({ loans }: { loans: Loan[] }) {
  const active = loans.filter(loan => !loan.returnedAt)   // API order kept: checkedOutAt descending
  const returned = loans.filter(loan => loan.returnedAt)
    // Newest return first; equal times by loan id, so the order never depends on the API's checkedOutAt order.
    .sort((a, b) => Date.parse(b.returnedAt!) - Date.parse(a.returnedAt!) || a.id.localeCompare(b.id))
  const groups = [
    { id: 'active-loans-heading', title: 'Active loans', items: active, empty: 'No active loans.' },
    { id: 'returned-loans-heading', title: 'Returned loans', items: returned, empty: 'No returned loans yet.' },
  ]
  return <>{groups.map(group => <div className="loan-group" role="group" aria-labelledby={group.id} key={group.id}>
    <h3 id={group.id}>{group.title} ({group.items.length})</h3>
    {group.items.length === 0 ? <p className="empty">{group.empty}</p> :
      <div className="record-list">{group.items.map(loan => <LoanRecord loan={loan} custodian={false} key={loan.id} />)}</div>}
  </div>)}</>
}

/**
 * FEAT-04 return (FR-12, AC-04R-10): custodian-only, two-step so a single misclick never closes a loan.
 * Review on #108: names carry the Asset ID so copies with the same name are distinguishable (F-7); focus moves to
 * "Confirm return" when the step opens, and Escape or "Keep loan" cancels and returns focus to Return (F-4).
 */
function ReturnLoan({ loan, busy, onReturn }: { loan: Loan; busy: boolean; onReturn: (loan: Loan) => void }) {
  const [confirming, setConfirming] = useState(false)
  const returnButton = useRef<HTMLButtonElement>(null)
  const confirmButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  useEffect(() => {
    if (confirming) confirmButton.current?.focus()
    else if (restoreFocus.current) { restoreFocus.current = false; returnButton.current?.focus() }
  }, [confirming])
  if (loan.status !== 'ACTIVE') return null
  const name = loan.asset?.name ?? loan.assetId
  const label = loan.asset?.name ? `${name}, ${loan.assetId}` : name
  const cancel = () => { restoreFocus.current = true; setConfirming(false) }
  if (!confirming) {
    return <button type="button" ref={returnButton} disabled={busy} aria-label={`Return ${label}`} onClick={() => setConfirming(true)}>Return</button>
  }
  return <div className="request-actions" role="group" aria-label={`Return confirmation for ${label}`}
    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); cancel() } }}>
    <small>Record that {name} ({loan.assetId}) is back with you now?</small>
    <button type="button" ref={confirmButton} disabled={busy} aria-label={`Confirm return of ${label}`}
      onClick={() => { if (!busy) { setConfirming(false); onReturn(loan) } }}>Confirm return</button>
    <button type="button" disabled={busy} onClick={cancel}>Keep loan</button>
  </div>
}

/**
 * FR-13 (AC-13-3, sprint-3-contracts §1): the custodian list shows overdue loans first, then by due date ascending.
 * Client-only: GET /api/loans/active keeps its checkedOutAt-descending order. Equal keys keep API order (stable sort).
 */
function custodianLoanOrder(loans: Loan[]): Loan[] {
  return [...loans].sort((a, b) => Number(b.overdue === true) - Number(a.overdue === true) || Date.parse(a.dueAt) - Date.parse(b.dueAt))
}

export default function Loans({ loans, status, onRetry, custodian, busy = false, onReturn }: {
  loans: Loan[]; status: LoanStatus; onRetry: () => void; custodian: boolean
  busy?: boolean; onReturn?: (loan: Loan) => void
}) {
  return <section className="panel" aria-labelledby="loans-heading" aria-busy={status === 'loading'}>
    <div className="section-heading"><h2 id="loans-heading">{custodian ? 'Active loans' : 'My loans'}</h2>
      {status === 'ready' && <span>{loans.length} records</span>}</div>
    {status === 'loading' && <p role="status">Loading loans…</p>}
    {status === 'error' && <div role="alert"><p>Loans could not be loaded.</p><button type="button" onClick={onRetry}>Retry loans</button></div>}
    {status === 'ready' && !custodian && <BorrowerLoanGroups loans={loans} />}
    {status === 'ready' && custodian && (loans.length === 0 ? <p className="empty">No loans to show yet.</p> :
      <div className="record-list">{custodianLoanOrder(loans).map(loan => <LoanRecord loan={loan} custodian key={loan.id}
        action={onReturn && <ReturnLoan loan={loan} busy={busy} onReturn={onReturn} />} />)}</div>)}
  </section>
}
