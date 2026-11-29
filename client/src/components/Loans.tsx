import { formatLocalTimestamp } from '../localDateTime'
import RecordIds from './RecordIds'
import { personName, type PersonName } from '../personName'

export type Loan = {
  id: string; assetId: string; borrowerId: string; requestId: string; checkoutCustodianId: string
  checkedOutAt: string; dueAt: string; returnedAt: string | null; status: 'ACTIVE' | 'RETURNED'
  // FEAT-05 (contract §4): opaque UUID only, never displayed to borrowers; null while the loan is active.
  returnCustodianId?: string | null
  // UAT-E03 (#63): readable names from the loan views; borrower and checkoutCustodian are sent to custodians only.
  // Optional so an older API or a checkout response still renders.
  asset?: { assetId: string; name: string }
  borrower?: PersonName
  checkoutCustodian?: PersonName
}

export type LoanStatus = 'loading' | 'ready' | 'error'

/** One loan record. The custodian view keeps the enum label; the borrower view uses a readable one (FEAT-05 AC-05R-8). */
function LoanRecord({ loan, custodian }: { loan: Loan; custodian: boolean }) {
  // FEAT-05: returnedAt is the source of truth for the borrower label (contract §5).
  const label = custodian ? loan.status : loan.returnedAt ? 'Returned' : 'Active'
  return <article className="record">
    <div><strong>{loan.asset?.name ?? loan.assetId} · {label}</strong>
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
  </article>
}

/** FEAT-05 (FR-11, AC-05R-8): the borrower's loans split into active and returned groups, each with its own empty message. */
function BorrowerLoanGroups({ loans }: { loans: Loan[] }) {
  const active = loans.filter(loan => !loan.returnedAt)   // API order kept: checkedOutAt descending
  const returned = loans.filter(loan => loan.returnedAt)
    .sort((a, b) => Date.parse(b.returnedAt!) - Date.parse(a.returnedAt!))   // newest return first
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

export default function Loans({ loans, status, onRetry, custodian }: {
  loans: Loan[]; status: LoanStatus; onRetry: () => void; custodian: boolean
}) {
  return <section className="panel" aria-labelledby="loans-heading" aria-busy={status === 'loading'}>
    <div className="section-heading"><h2 id="loans-heading">{custodian ? 'Active loans' : 'My loans'}</h2>
      {status === 'ready' && <span>{loans.length} records</span>}</div>
    {status === 'loading' && <p role="status">Loading loans…</p>}
    {status === 'error' && <div role="alert"><p>Loans could not be loaded.</p><button type="button" onClick={onRetry}>Retry loans</button></div>}
    {status === 'ready' && !custodian && <BorrowerLoanGroups loans={loans} />}
    {status === 'ready' && custodian && (loans.length === 0 ? <p className="empty">No loans to show yet.</p> :
      <div className="record-list">{loans.map(loan => <LoanRecord loan={loan} custodian key={loan.id} />)}</div>)}
  </section>
}
