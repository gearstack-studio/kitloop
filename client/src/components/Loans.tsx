import { useEffect, useRef, useState } from 'react'
import { formatLocalTimestamp } from '../localDateTime'
import RecordIds from './RecordIds'
import { personName, type PersonName } from '../personName'

export type Loan = {
  id: string; assetId: string; borrowerId: string; requestId: string; checkoutCustodianId: string
  checkedOutAt: string; dueAt: string; returnedAt: string | null; status: 'ACTIVE' | 'RETURNED'
  returnCustodianId?: string | null
  // UAT-E03 (#63): readable names from the loan views; borrower and checkoutCustodian are sent to custodians only.
  // Optional so an older API or a checkout response still renders.
  asset?: { assetId: string; name: string }
  borrower?: PersonName
  checkoutCustodian?: PersonName
  returnCustodian?: PersonName | null
}

export type LoanStatus = 'loading' | 'ready' | 'error'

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

export default function Loans({ loans, status, onRetry, custodian, busy = false, onReturn }: {
  loans: Loan[]; status: LoanStatus; onRetry: () => void; custodian: boolean
  busy?: boolean; onReturn?: (loan: Loan) => void
}) {
  return <section className="panel" aria-labelledby="loans-heading" aria-busy={status === 'loading'}>
    <div className="section-heading"><h2 id="loans-heading">{custodian ? 'Active loans' : 'My loans'}</h2>
      {status === 'ready' && <span>{loans.length} records</span>}</div>
    {status === 'loading' && <p role="status">Loading loans…</p>}
    {status === 'error' && <div role="alert"><p>Loans could not be loaded.</p><button type="button" onClick={onRetry}>Retry loans</button></div>}
    {status === 'ready' && (loans.length === 0 ? <p className="empty">No loans to show yet.</p> :
      <div className="record-list">{loans.map(loan => <article className="record" key={loan.id}>
        <div><strong>{loan.asset?.name ?? loan.assetId} · {loan.status}</strong>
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
        {custodian && onReturn && <ReturnLoan loan={loan} busy={busy} onReturn={onReturn} />}
      </article>)}</div>)}
  </section>
}
