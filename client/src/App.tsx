import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import Brand from './components/Brand'
import Landing from './Landing'
import Backdrop from './components/Backdrop'
import Catalog, { type Asset, type CatalogStatus } from './components/Catalog'
import { categoriesOf, filterQuery, filtersFromSearch, noFilters, type CatalogFilters } from './catalogFilters'
import Requests, { BorrowRequestForm, type BorrowRequest, type RequestStatus } from './components/Requests'
import Checkout from './components/Checkout'
import IdentityTag from './components/IdentityTag'
import BorrowerNav from './components/BorrowerNav'
import { CancelRequest, DeclineRequest } from './components/RequestActions'
import Loans, { type Loan, type LoanStatus } from './components/Loans'
import BorrowingLimit from './components/BorrowingLimit'
import AssetCreate, { type AssetCreateResult, type AssetDraft } from './components/AssetCreate'
import InventorySummary, { type InventoryCounts, type InventorySummaryStatus } from './components/InventorySummary'
import Inventory, { type AssetEdit, type AssetEditResult, type InventoryAsset, type InventoryStatus } from './components/Inventory'
import { isBorrowingQuota, type BorrowingQuota, type QuotaStatus } from './borrowingQuota'
import { AmbientButton, AmbientLink } from './components/Ambient'
import { AuthButton, AuthCard, Field } from './components/Auth'
import { navigate, usePath } from './navigation'
import { borrowEligibility, type QuotaState } from './borrowEligibility'
import { formatLocalTimestamp } from './localDateTime'
import './App.css'
import './Login.css'

// UAT-E03 (#63): username is the signed-in user's own name from /auth/me or login; optional for an older API.
type Identity = { id: string; role: 'BORROWER' | 'CUSTODIAN'; username?: string }
// PR #72 P1: phase 1 of the lifecycle rollout reads every request status but offers no lifecycle actions.
type Features = { requestLifecycleActions?: boolean; loanMaxDays?: number | null; borrowingQuota?: boolean }
const lifecycleActionsOn = (features?: Features) => features?.requestLifecycleActions === true
// CR-01 r4 (#82): the pending-request quota is shown and enforced client-side only when the server says it is active.
// An absent or non-true flag means the pre-CR-01 behaviour, with no quota request at all.
const borrowingQuotaOn = (features?: Features) => features?.borrowingQuota === true
const QUOTA_REFRESH_FAILED = 'The action succeeded, but your borrowing limit could not be refreshed. Retry it before submitting another request.'
// UAT-E02 (#62): the server's maximum loan duration in days (null = none configured). Anything unexpected is treated as
// no client-side maximum; the server still enforces its own setting.
const loanMaxDaysOf = (features?: Features) => Number.isInteger(features?.loanMaxDays) && (features?.loanMaxDays ?? 0) > 0 ? features!.loanMaxDays! : null
const apiBase = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000'

class ApiFailure extends Error {
  status: number
  // NFR-03: per-field messages from a 400/409 (FEAT-07 asset creation); absent for other errors.
  fields?: Record<string, string>
  constructor(status: number, message: string, fields?: Record<string, string>) { super(message); this.status = status; this.fields = fields }
}

async function api<T>(path: string, options: RequestInit = {}, csrf?: string): Promise<{ data: T; token?: string }> {
  let response: Response
  try {
    response = await fetch(`${apiBase}/api${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new ApiFailure(0, 'Unable to reach the KitLoop API. Please try again.')
  }
  const body = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) throw new ApiFailure(response.status, body?.error?.message ?? 'The request could not be completed.',
    body?.error?.fields && typeof body.error.fields === 'object' ? body.error.fields : undefined)
  return { data: body as T, token: response.headers.get('X-CSRF-Token') ?? undefined }
}

function App() {
  const sessionEpoch = useRef(0)
  const requestReadId = useRef(0)
  const loanReadId = useRef(0)
  const quotaReadId = useRef(0)
  const inventoryReadId = useRef(0)
  const summaryReadId = useRef(0)
  const previousRoute = useRef<string | null | undefined>(undefined)
  const path = usePath()
  const [identity, setIdentity] = useState<Identity | null>(null)
  const [lifecycleActions, setLifecycleActions] = useState(false)
  const [loanMaxDays, setLoanMaxDays] = useState<number | null>(null)
  const [csrf, setCsrf] = useState('')
  const [checking, setChecking] = useState(true)
  const [busy, setBusy] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [assets, setAssets] = useState<Asset[]>([])
  const [catalogStatus, setCatalogStatus] = useState<CatalogStatus>('loading')
  // FR-16: `assets` stays the unfiltered catalog (checkout picker, request form, category list, eligibility);
  // the catalog panel shows `filteredRead` while any criterion is set.
  const [filters, setFilters] = useState<CatalogFilters>(() => filtersFromSearch(window.location.search))
  const [filteredRead, setFilteredRead] = useState<{ query: string; status: 'ready' | 'error'; assets: Asset[] } | null>(null)
  const [filterRetry, setFilterRetry] = useState(0)
  const [requests, setRequests] = useState<BorrowRequest[]>([])
  const [requestStatus, setRequestStatus] = useState<RequestStatus>('loading')
  const [selectedAsset, setSelectedAsset] = useState('')
  const [loans, setLoans] = useState<Loan[]>([])
  const [loanStatus, setLoanStatus] = useState<LoanStatus>('loading')
  const [quotaEnabled, setQuotaEnabled] = useState(false)
  const [quota, setQuota] = useState<BorrowingQuota | null>(null)
  const [quotaStatus, setQuotaStatus] = useState<QuotaStatus>('loading')
  // FR-15 (#125): the custodian's assigned assets (GET /api/inventory/assets), retired ones included.
  const [inventory, setInventory] = useState<InventoryAsset[]>([])
  const [inventoryStatus, setInventoryStatus] = useState<InventoryStatus>('loading')
  const [summary, setSummary] = useState<InventoryCounts | null>(null)
  const [summaryStatus, setSummaryStatus] = useState<InventorySummaryStatus>('loading')

  const endSession = useCallback((message: string) => {
    sessionEpoch.current++
    setFilters(noFilters); setFilteredRead(null)
    setIdentity(null); setLifecycleActions(false); setLoanMaxDays(null); setCsrf(''); setAssets([]); setCatalogStatus('loading'); setRequests([]); setRequestStatus('loading'); setSelectedAsset(''); setLoans([]); setLoanStatus('loading'); setQuotaEnabled(false); setQuota(null); setQuotaStatus('loading'); setInventory([]); setInventoryStatus('loading'); setSummary(null); setSummaryStatus('loading'); setNotice(message); setError('')
  }, [])

  // FR-17: custodians only. Read with the inventory list (sign-in, every refresh after an action, retry); a refresh keeps
  // the current counts on screen, marked busy by refreshData, until the new ones arrive.
  const loadSummary = useCallback((role: Identity['role'], signal?: AbortSignal) => {
    if (role !== 'CUSTODIAN') return Promise.resolve()
    const epoch = sessionEpoch.current
    const readId = ++summaryReadId.current
    const isCurrent = () => !signal?.aborted && epoch === sessionEpoch.current && readId === summaryReadId.current
    return api<InventoryCounts>('/inventory/summary', { signal }).then(({ data }) => {
      if (!isCurrent()) return
      setSummary(data)
      setSummaryStatus('ready')
    }, (failure: ApiFailure) => {
      if (!isCurrent()) return
      if (failure.status === 401) endSession('Your session has ended. Please sign in again.')
      else setSummaryStatus('error')
    })
  }, [endSession])

  // FR-15: custodians only. A refresh keeps the current list on screen until the new one arrives (no loading flash).
  // FR-17: the summary is read at the same moments, so it follows every action that changes the list.
  const loadInventory = useCallback((role: Identity['role'], signal?: AbortSignal) => {
    if (role !== 'CUSTODIAN') return Promise.resolve()
    void loadSummary(role, signal)
    const epoch = sessionEpoch.current
    const readId = ++inventoryReadId.current
    const isCurrent = () => !signal?.aborted && epoch === sessionEpoch.current && readId === inventoryReadId.current
    return api<InventoryAsset[]>('/inventory/assets', { signal }).then(({ data }) => {
      if (!isCurrent()) return
      setInventory(data)
      setInventoryStatus('ready')
    }, (failure: ApiFailure) => {
      if (!isCurrent()) return
      if (failure.status === 401) endSession('Your session has ended. Please sign in again.')
      else setInventoryStatus('error')
    })
  }, [endSession, loadSummary])

  const loadRequests = useCallback((role: Identity['role'], options: {
    signal?: AbortSignal; reportRefreshFailure?: boolean
  } = {}) => {
    const epoch = sessionEpoch.current
    const readId = ++requestReadId.current
    const isCurrent = () => !options.signal?.aborted && epoch === sessionEpoch.current && readId === requestReadId.current
    return api<BorrowRequest[]>(role === 'BORROWER' ? '/requests/mine' : '/requests/pending', { signal: options.signal }).then(({ data }) => {
      if (!isCurrent()) return
      setRequests(data)
      setRequestStatus('ready')
    }, (failure: ApiFailure) => {
      if (!isCurrent()) return
      if (failure.status === 401) endSession('Your session has ended. Please sign in again.')
      else {
        setRequestStatus('error')
        if (options.reportRefreshFailure) throw failure
      }
    })
  }, [endSession])

  const loadLoans = useCallback((role: Identity['role'], signal?: AbortSignal) => {
    const epoch = sessionEpoch.current
    const readId = ++loanReadId.current
    const isCurrent = () => !signal?.aborted && epoch === sessionEpoch.current && readId === loanReadId.current
    return api<Loan[]>(role === 'BORROWER' ? '/loans/mine' : '/loans/active', { signal }).then(({ data }) => {
      if (!isCurrent()) return
      setLoans(data)
      setLoanStatus('ready')
    }, (failure: ApiFailure) => {
      if (!isCurrent()) return
      if (failure.status === 401) endSession('Your session has ended. Please sign in again.')
      else setLoanStatus('error')
    })
  }, [endSession])

  // CR-01 (#82): the server is authoritative for the quota; the client never derives it from cached request lists.
  // Only a signed-in borrower with the feature on reads it. Session epoch and read id discard stale responses.
  const loadQuota = useCallback((options: { signal?: AbortSignal; reportFailure?: boolean } = {}) => {
    if (!quotaEnabled || identity?.role !== 'BORROWER') return Promise.resolve()
    const epoch = sessionEpoch.current
    const readId = ++quotaReadId.current
    const isCurrent = () => !options.signal?.aborted && epoch === sessionEpoch.current && readId === quotaReadId.current
    // State changes only when the response arrives (as loadRequests does); callers that show "loading" set it first.
    return api<unknown>('/borrowing-quota', { signal: options.signal }).then(({ data }) => {
      if (!isCurrent()) return
      if (!isBorrowingQuota(data)) throw new ApiFailure(0, 'Borrowing limit could not be loaded.')
      setQuota(data)
      setQuotaStatus('ready')
      setError(current => current === QUOTA_REFRESH_FAILED ? '' : current)
    }).catch((failure: ApiFailure) => {
      if (!isCurrent()) return
      if (failure.status === 401) { endSession('Your session has ended. Please sign in again.'); return }
      setQuota(null)
      setQuotaStatus('error')
      if (options.reportFailure) throw failure
    })
  }, [endSession, identity, quotaEnabled])

  useEffect(() => {
    let active = true
    api<Identity & { features?: Features }>('/auth/me').then(({ data, token }) => {
      if (active) { setIdentity({ id: data.id, role: data.role, username: data.username }); setLifecycleActions(lifecycleActionsOn(data.features)); setLoanMaxDays(loanMaxDaysOf(data.features)); setQuotaEnabled(borrowingQuotaOn(data.features)); setCsrf(token ?? '') }
    }).catch((failure: ApiFailure) => {
      if (active && failure.status !== 401) setError(failure.message)
    }).finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!identity) return
    const epoch = sessionEpoch.current
    let active = true
    api<Asset[]>('/assets').then(({ data }) => {
      if (active && epoch === sessionEpoch.current) { setAssets(data); setCatalogStatus('ready') }
    }).catch((failure: ApiFailure) => {
      if (!active || epoch !== sessionEpoch.current) return
      if (failure.status === 401) endSession('Your session has ended. Please sign in again.')
      else setCatalogStatus('error')
    })
    const controller = new AbortController()
    void loadRequests(identity.role, { signal: controller.signal })
    void loadLoans(identity.role, controller.signal)
    void loadInventory(identity.role, controller.signal)
    return () => { active = false; controller.abort() }
  }, [identity, endSession, loadLoans, loadRequests, loadInventory])

  // FR-16 filtered catalog read. It reruns when the criteria change, after every unfiltered catalog refresh (checkout,
  // return, create...) and on retry. A superseded read is aborted and its late response ignored.
  const filterParams = filterQuery(filters)
  useEffect(() => {
    if (!identity || !filterParams) return
    const epoch = sessionEpoch.current
    const controller = new AbortController()
    const isCurrent = () => !controller.signal.aborted && epoch === sessionEpoch.current
    api<Asset[]>(`/assets${filterParams}`, { signal: controller.signal }).then(({ data }) => {
      if (isCurrent()) setFilteredRead({ query: filterParams, status: 'ready', assets: data })
    }, (failure: ApiFailure) => {
      if (!isCurrent()) return
      if (failure.status === 401) endSession('Your session has ended. Please sign in again.')
      else setFilteredRead({ query: filterParams, status: 'error', assets: [] })
    })
    return () => controller.abort()
  }, [identity, filterParams, assets, filterRetry, endSession])

  // FR-16 panel content. While a newer filtered read is in flight, the cards already on screen stay (marked busy)
  // instead of flashing "Loading equipment…" after every debounce (PR #133 review suggestion 1).
  const catalogView: { assets: Asset[]; status: CatalogStatus; refreshing: boolean } =
    !filterParams || catalogStatus !== 'ready' ? { assets, status: catalogStatus, refreshing: false }
    : filteredRead?.query === filterParams ? { assets: filteredRead.assets, status: filteredRead.status, refreshing: false }
    : { assets: filteredRead?.status === 'ready' ? filteredRead.assets : assets, status: 'ready', refreshing: true }

  // FR-16: the URL carries the criteria on the dashboard, so a reload keeps them.
  useEffect(() => {
    if (!identity || path !== '/dashboard' || window.location.search === filterParams) return
    window.history.replaceState(null, '', `${window.location.pathname}${filterParams}`)
  }, [identity, path, filterParams])

  // CR-01 (#82): read the quota on borrower sign-in and on session restore.
  useEffect(() => {
    if (!identity || identity.role !== 'BORROWER' || !quotaEnabled) return
    const controller = new AbortController()
    void loadQuota({ signal: controller.signal })
    return () => controller.abort()
  }, [identity, quotaEnabled, loadQuota])

  async function refreshData(role: Identity['role']) {
    const epoch = sessionEpoch.current
    setLoanStatus('loading')
    if (role === 'CUSTODIAN') setSummaryStatus('loading') // FR-17: keep the current counts, marked busy (aria-busy)
    const [catalog] = await Promise.all([
      api<Asset[]>('/assets'),
      loadRequests(role, { reportRefreshFailure: true }),
      loadLoans(role),
      loadInventory(role),
    ])
    if (epoch === sessionEpoch.current) {
      setAssets(catalog.data); setCatalogStatus('ready')
    }
  }

  function retryRequests() {
    if (!identity) return
    setRequestStatus('loading')
    void loadRequests(identity.role)
  }

  async function retryCatalog() {
    const epoch = sessionEpoch.current
    setCatalogStatus('loading')
    try {
      const result = await api<Asset[]>('/assets')
      if (epoch === sessionEpoch.current) { setAssets(result.data); setCatalogStatus('ready') }
    } catch (failure) {
      if (epoch !== sessionEpoch.current) return
      if ((failure as ApiFailure).status === 401) endSession('Your session has ended. Please sign in again.')
      else setCatalogStatus('error')
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!username.trim() || !password) { setError('Enter both a username and password.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await api<{ user: Identity; features?: Features }>('/auth/login', {
        method: 'POST', body: JSON.stringify({ username: username.trim(), password }),
      })
      sessionEpoch.current++
      setCsrf(result.token ?? ''); setIdentity(result.data.user); setLifecycleActions(lifecycleActionsOn(result.data.features)); setLoanMaxDays(loanMaxDaysOf(result.data.features)); setQuotaEnabled(borrowingQuotaOn(result.data.features)); setUsername('')
    } catch (failure) {
      const issue = failure as ApiFailure
      setError(issue.status === 401 ? 'Invalid username or password.' : issue.message)
    } finally { setPassword(''); setBusy(false) }
  }

  async function signOut() {
    setBusy(true); setError('')
    try {
      await api('/auth/logout', { method: 'POST' }, csrf)
      endSession('You have signed out.')
    } catch (failure) {
      const issue = failure as ApiFailure
      if (issue.status === 401) endSession('Your session has ended. Please sign in again.')
      else setError(issue.message)
    } finally { setBusy(false) }
  }

  async function act<T = unknown>(path: string, body: object, message: string | ((result: T) => string)) {
    if (!identity) return
    const epoch = sessionEpoch.current
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await api<T>(path, { method: 'POST', body: JSON.stringify(body) }, csrf)
      if (epoch !== sessionEpoch.current) return
      setNotice(typeof message === 'function' ? message(data) : message)
      setSelectedAsset('')
      // CR-01 (#82): re-read the quota with the existing refresh. A failed quota read never repeats the mutation; it
      // reports the success and the failed refresh separately, and new submissions stay disabled until a reload succeeds.
      if (quotaEnabled && identity.role === 'BORROWER') setQuotaStatus('loading')
      const quotaRefresh = loadQuota({ reportFailure: true }).then(() => true, () => false)
      try { await refreshData(identity.role) } catch (failure) {
        if (epoch !== sessionEpoch.current) return
        if ((failure as ApiFailure).status === 401) endSession('Your session has ended. Please sign in again.')
        else { setCatalogStatus('error'); setError('The action succeeded, but updated records could not be loaded. Retry loading before submitting again.') }
      }
      const quotaRefreshed = await quotaRefresh
      if (!quotaRefreshed && epoch === sessionEpoch.current) setError(current => current || QUOTA_REFRESH_FAILED)
    } catch (failure) {
      if (epoch !== sessionEpoch.current) return
      const issue = failure as ApiFailure
      if (issue.status === 401) endSession('Your session has ended. Please sign in again.')
      else {
        // A 409 means server state changed under us; refetch so the catalog shows current availability (FEAT-02 AC-13).
        if (issue.status === 409) {
          // CR-01 (#82): a 409 (including BORROWING_QUOTA_EXCEEDED) also re-reads the quota; a failure shows the panel alert.
          if (quotaEnabled && identity.role === 'BORROWER') setQuotaStatus('loading')
          void loadQuota()
          try { await refreshData(identity.role) } catch (refreshFailure) {
            if (epoch !== sessionEpoch.current) return
            if ((refreshFailure as ApiFailure).status === 401) { endSession('Your session has ended. Please sign in again.'); return }
            setCatalogStatus('error')
          }
        }
        if (epoch === sessionEpoch.current) setError(issue.status === 403 ? 'You do not have permission for this action.' : issue.message)
      }
    } finally { setBusy(false) }
  }

  // FEAT-07 asset creation (FR-14). Kept apart from act(): the form needs the server's per-field messages back, and a
  // created asset needs a catalog refresh but no quota re-read (custodians have no quota).
  async function createAsset(draft: AssetDraft): Promise<AssetCreateResult> {
    if (!identity) return { ok: false, fields: {} }
    const epoch = sessionEpoch.current
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await api<Asset>('/assets', { method: 'POST', body: JSON.stringify(draft) }, csrf)
      if (epoch !== sessionEpoch.current) return { ok: false, fields: {} }
      setNotice(`Added ${data.assetId} ${data.name}; it is now in the catalog and available.`)
      try { await refreshData(identity.role) } catch (failure) {
        if (epoch !== sessionEpoch.current) return { ok: true }
        if ((failure as ApiFailure).status === 401) endSession('Your session has ended. Please sign in again.')
        else { setCatalogStatus('error'); setError('The equipment was added, but the catalog could not be refreshed. Retry loading.') }
      }
      return { ok: true }
    } catch (failure) {
      if (epoch !== sessionEpoch.current) return { ok: false, fields: {} }
      const issue = failure as ApiFailure
      if (issue.status === 401) { endSession('Your session has ended. Please sign in again.'); return { ok: false, fields: {} } }
      setError(issue.status === 403 ? 'You do not have permission for this action.' : issue.message)
      return { ok: false, fields: issue.fields ?? {} }
    } finally { setBusy(false) }
  }

  // FEAT-07 edit (FR-15). Like createAsset: the form needs the server's per-field messages back.
  async function editAsset(asset: InventoryAsset, edit: AssetEdit): Promise<AssetEditResult> {
    if (!identity) return { ok: false, fields: {} }
    const epoch = sessionEpoch.current
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await api<Asset>(`/assets/${encodeURIComponent(asset.assetId)}`, { method: 'PATCH', body: JSON.stringify(edit) }, csrf)
      if (epoch !== sessionEpoch.current) return { ok: false, fields: {} }
      setNotice(`Saved ${data.assetId} ${data.name}.`)
      try { await refreshData(identity.role) } catch (failure) {
        if (epoch !== sessionEpoch.current) return { ok: true }
        if ((failure as ApiFailure).status === 401) endSession('Your session has ended. Please sign in again.')
        else { setCatalogStatus('error'); setError('The changes were saved, but the catalog could not be refreshed. Retry loading.') }
      }
      return { ok: true }
    } catch (failure) {
      if (epoch !== sessionEpoch.current) return { ok: false, fields: {} }
      const issue = failure as ApiFailure
      if (issue.status === 401) { endSession('Your session has ended. Please sign in again.'); return { ok: false, fields: {} } }
      setError(issue.status === 403 ? 'You do not have permission for this action.' : issue.message)
      return { ok: false, fields: issue.fields ?? {} }
    } finally { setBusy(false) }
  }

  // FEAT-07 retire (FR-15). act() posts {} with CSRF and refreshes the catalog, requests, loans and inventory.
  function retireAsset(asset: InventoryAsset) {
    void act<{ declinedRequests?: number }>(`/assets/${encodeURIComponent(asset.assetId)}/retire`, {}, result => {
      const declined = result.declinedRequests ?? 0
      return `Retired ${asset.assetId} ${asset.name}. It is no longer borrowable${declined === 0 ? '.'
        : `; ${declined} pending ${declined === 1 ? 'request was' : 'requests were'} declined.`}`
    })
  }

  const route = path === '/' || path === '/login' || path === '/dashboard' || path === '/requests' ? path : null
  // #91 (R05): entering My requests re-reads the quota (effect below). Invalidate the held quota in the same render that
  // changes the route, so stale capacity is never shown as usable or authorizes a request while that read is pending.
  const [quotaRoute, setQuotaRoute] = useState(route)
  if (route !== quotaRoute) {
    setQuotaRoute(route)
    if (route === '/requests' && quotaEnabled && identity?.role === 'BORROWER') setQuotaStatus('loading')
  }

  useEffect(() => {
    if (checking) return
    if ((route === '/dashboard' || route === '/requests') && !identity) navigate('/login', { replace: true })
    else if (route === '/requests' && identity?.role === 'CUSTODIAN') navigate('/dashboard', { replace: true })
    else if (route === '/login' && identity) navigate('/dashboard', { replace: true })
  }, [checking, identity, route])

  // CR-01 (#82): entering My requests re-reads the quota, so recovery done elsewhere (a custodian decline or checkout)
  // is shown. The first render is skipped: sign-in and restore already read it, so there is no duplicate request.
  useEffect(() => {
    const previous = previousRoute.current
    previousRoute.current = route
    if (previous === undefined || previous === route || route !== '/requests') return
    void loadQuota()
  }, [route, loadQuota])

  const quotaState: QuotaState = !quotaEnabled ? 'off'
    : quotaStatus === 'error' ? 'error'
    : quotaStatus !== 'ready' || !quota ? 'unknown' : quota.canSubmitRequest ? 'available' : 'reached'
  // New submissions need a known quota with capacity. Cancel and other recovery actions are never gated by the quota.
  const quotaAllowsRequest = quotaState === 'off' || quotaState === 'available'

  if (route === '/') return <Landing authenticated={!checking && !!identity} />
  if (!route) return <div className="shell shell--login">
    <header className="topbar"><Brand /></header>
    <AuthCard title="Page not found" subtitle="The page you requested is unavailable.">
      <AmbientLink href="/">Back to home</AmbientLink>
    </AuthCard>
  </div>
  if (checking) return <main className="centered"><p role="status">Checking your session…</p></main>

  return <div className={`shell ${identity ? 'shell--authenticated' : 'shell--login'}`}>
    {!identity && <Backdrop />}
    <header className="topbar"><Brand />
      {!identity && <AmbientLink variant="secondary" href="/">← Back to home</AmbientLink>}
      {identity && <div className="topbar-controls"><IdentityTag identity={identity} /><AmbientButton variant="secondary" onClick={signOut} disabled={busy}>{busy ? 'Please wait…' : 'Sign out'}</AmbientButton></div>}
    </header>
    {!identity ? <AuthCard title="Welcome back" subtitle="Sign in to your KitLoop account.">
        <form onSubmit={signIn}>
          <Field id="username" label="Username" value={username} onChange={event => setUsername(event.target.value)} autoComplete="username" required />
          <Field id="password" label="Password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required />
          <AuthButton busy={busy}>{busy ? 'Signing in…' : 'Sign In'}</AuthButton>
        </form>
        {error && <p className="alert" role="alert">{error}</p>}{notice && <p className="notice" role="status">{notice}</p>}
      </AuthCard>
    : <main className="dashboard">
      <div className="page-heading"><div><span className="eyebrow">{identity.role} WORKSPACE</span><h1>{identity.role === 'BORROWER' ? 'Find your next tool.' : 'Manage the handoff.'}</h1><p>{identity.role === 'BORROWER' ? 'Browse equipment and follow your requests and loans.' : 'Review requests and check out equipment in your assigned inventory.'}</p></div></div>
      {error && <p className="alert" role="alert">{error}</p>}{notice && <p className="notice" role="status">{notice}</p>}
      {identity.role === 'BORROWER' && <BorrowerNav path={route} />}
      {identity.role === 'CUSTODIAN' && <AssetCreate busy={busy} onCreate={createAsset} />}
      {identity.role === 'CUSTODIAN' && <InventorySummary counts={summary} status={summaryStatus}
        onRetry={() => { setSummaryStatus('loading'); void loadSummary(identity.role) }} />}
      {identity.role === 'CUSTODIAN' && <Inventory assets={inventory} status={inventoryStatus} busy={busy}
        descriptions={Object.fromEntries(assets.map(asset => [asset.assetId, asset.description]))}
        onRetry={() => { setInventoryStatus('loading'); void loadInventory(identity.role) }}
        onEdit={editAsset} onRetire={retireAsset} />}
      {route !== '/requests' && <Catalog
        assets={catalogView.assets} status={catalogView.status} refreshing={catalogView.refreshing}
        onRetry={!filterParams || catalogStatus !== 'ready' ? retryCatalog : () => setFilterRetry(count => count + 1)}
        filters={filters} categories={categoriesOf(assets)}
        onFilters={next => { if (!filterQuery(next)) setFilteredRead(null); setFilters(next) }}
        canRequest={identity.role === 'BORROWER'} requests={requests} requestStatus={requestStatus}
        busy={busy} quota={identity.role === 'BORROWER' ? quotaState : 'off'}
        onRetryQuota={() => { setQuotaStatus('loading'); void loadQuota() }}
        onRequest={assetId => { setSelectedAsset(assetId); navigate('/requests') }} />}
      {identity.role === 'BORROWER' && route === '/requests' && <>
        {quotaEnabled && <BorrowingLimit status={quotaStatus} quota={quota} busy={busy}
          onRetry={() => { setQuotaStatus('loading'); void loadQuota() }} onRefresh={() => { setQuotaStatus('loading'); void loadQuota() }} />}
        {catalogStatus === 'error' && <div role="alert"><p>Available equipment could not be loaded.</p><button onClick={retryCatalog}>Retry equipment</button></div>}
        <BorrowRequestForm assets={assets} requests={requests} selected={selectedAsset} onSelect={setSelectedAsset} busy={busy}
          ready={catalogStatus === 'ready' && requestStatus === 'ready' && quotaAllowsRequest} onSubmit={event => {
            event.preventDefault()
            if (busy || catalogStatus !== 'ready' || requestStatus !== 'ready' || !quotaAllowsRequest ||
              !assets.some(asset => asset.assetId === selectedAsset && borrowEligibility(asset, requests) === 'eligible')) return
            void act('/requests', { assetId: selectedAsset }, 'Borrow request submitted with PENDING status.')
          }} />
      </>}
      <Requests requests={requests} status={requestStatus} onRetry={retryRequests} custodian={identity.role === 'CUSTODIAN'}>
        {item => identity.role === 'CUSTODIAN' ? <div className="request-actions">
          <Checkout request={item} busy={busy} maxLoanDays={loanMaxDays}
            ready={catalogStatus === 'ready'} available={assets.some(asset => asset.assetId === item.assetId && asset.available)}
            onCheckout={(entry, dueAt) => { void act(`/requests/${entry.id}/checkout`, { assetId: entry.assetId, dueAt }, lifecycleActions
              ? 'Checkout recorded. Request CHECKED_OUT and active loan created. Any other pending requests for this equipment were declined.'
              : 'Checkout recorded. Request CHECKED_OUT and active loan created.') }} />
          {lifecycleActions && <DeclineRequest request={item} busy={busy}
            onDecline={(entry, reason) => { void act(`/requests/${entry.id}/decline`, { reason }, 'Request declined.') }} />}
        </div> : lifecycleActions && <CancelRequest request={item} busy={busy}
          onCancel={entry => { void act(`/requests/${entry.id}/cancel`, {}, 'Request cancelled.') }} />}
      </Requests>
      <Loans loans={loans} status={loanStatus} custodian={identity.role === 'CUSTODIAN'} busy={busy}
        onRetry={() => { setLoanStatus('loading'); void loadLoans(identity.role) }}
        onReturn={identity.role === 'CUSTODIAN' ? loan => {
          // FEAT-04 return (FR-12): server assigns time and actor; the notice reports the committed return time and the
          // asset state the server recomputed in the same transaction (contract r2 section 3.4).
          void act<Loan & { assetState?: 'AVAILABLE' | 'RETIRED' }>(`/loans/${loan.id}/return`, {}, returned =>
            `Return recorded: ${loan.asset?.name ?? loan.assetId} returned${returned.returnedAt ? ` ${formatLocalTimestamp(returned.returnedAt)}` : ''}${returned.assetState === 'RETIRED' ? '; the asset stays retired.' : ' and available again.'}`)
        } : undefined} />
    </main>}
  </div>
}

export default App
