// FEAT-02 search and filter UI (FR-16, AC-16-4): STS TS-16-04 in docs/sprints/sprint-3/sprint-3-contracts.md §3.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'

type Item = { assetId: string; name: string; category: string; description: string; available: boolean }
const items: Item[] = [
  { assetId: 'KL-CAM-001', name: 'Mirrorless camera', category: 'Camera', description: 'Body', available: true },
  { assetId: 'KL-CAM-002', name: 'Field camera', category: 'Camera', description: 'Rugged body', available: false },
  { assetId: 'KL-MIC-001', name: 'Field microphone', category: 'Audio', description: 'Shotgun mic', available: true },
]
let queries: string[]
let hold: Record<string, (() => void) | undefined>
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'test-csrf' } })
}
// A server-like filter, so the UI can be checked against what the API would return.
function filtered(params: URLSearchParams) {
  const q = params.get('q')?.toLowerCase(), category = params.get('category')?.toLowerCase(), available = params.get('available')
  return items.filter(item => (!q || item.assetId.toLowerCase().includes(q) || item.name.toLowerCase().includes(q)) &&
    (!category || item.category.toLowerCase() === category) && (!available || String(item.available) === available))
}

beforeEach(() => {
  window.history.replaceState(null, '', '/dashboard')
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  queries = []; hold = {}
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input)
    if (url.pathname === '/api/auth/me') return json({ id: 'B1', role: 'BORROWER', username: 'borrower' })
    if (url.pathname === '/api/assets') {
      queries.push(url.search)
      const respond = () => json(filtered(url.searchParams))
      const key = url.searchParams.get('q') ?? ''
      if (hold[key] === undefined && key in hold) return new Promise<Response>(resolve => { hold[key] = () => resolve(respond()) })
      return respond()
    }
    if (url.pathname === '/api/requests/mine' || url.pathname === '/api/loans/mine') return json([])
    throw new Error(`Unexpected API: ${url.pathname}`)
  }))
})

const catalog = () => screen.getByRole('region', { name: 'Equipment catalog' })
const shown = () => within(catalog()).queryAllByRole('article').map(card => within(card).getByText(/^KL-/).textContent)
const search = () => within(catalog()).getByRole('searchbox', { name: 'Search equipment' }) as HTMLInputElement
const category = () => within(catalog()).getByRole('combobox', { name: 'Category' }) as HTMLSelectElement
const availability = () => within(catalog()).getByRole('combobox', { name: 'Availability' }) as HTMLSelectElement

describe('FR-16 catalog search and filter UI (mocked HTTP)', () => {
  it('TS-16-04 [RED]: shows a search box, a category list built from the unfiltered catalog, and an availability filter', async () => {
    render(<App />)
    await vi.waitFor(() => expect(shown()).toHaveLength(3))
    expect(search().value).toBe('')
    expect([...category().options].map(option => option.textContent)).toEqual(['All categories', 'Audio', 'Camera'])
    expect([...availability().options].map(option => option.textContent)).toEqual(['Any availability', 'Available only', 'Checked out only'])
    expect(queries).toEqual([''])
  })

  it('TS-16-04 [RED]: typing is debounced into one server query, and the URL keeps it', async () => {
    render(<App />)
    await vi.waitFor(() => expect(shown()).toHaveLength(3))
    await userEvent.type(search(), 'field')
    await vi.waitFor(() => expect(shown()).toEqual(['KL-CAM-002', 'KL-MIC-001']))
    expect(queries).toEqual(['', '?q=field'])
    expect(window.location.search).toBe('?q=field')
    expect(window.location.pathname).toBe('/dashboard')
  })

  it('TS-16-04 [RED]: category and availability apply at once and combine with the search text (AND)', async () => {
    render(<App />)
    await vi.waitFor(() => expect(shown()).toHaveLength(3))
    await userEvent.selectOptions(category(), 'Camera')
    await vi.waitFor(() => expect(shown()).toEqual(['KL-CAM-001', 'KL-CAM-002']))
    await userEvent.selectOptions(availability(), 'Available only')
    await vi.waitFor(() => expect(shown()).toEqual(['KL-CAM-001']))
    await userEvent.type(search(), 'mirror')
    await vi.waitFor(() => expect(queries.at(-1)).toBe('?q=mirror&category=Camera&available=true'))
    // Wait for the response to render, not only for the request to be sent (CI run 47341243400 caught this race).
    await vi.waitFor(() => expect(catalog().getAttribute('aria-busy')).toBe('false'))
    expect(shown()).toEqual(['KL-CAM-001'])
    // The category list still comes from the unfiltered catalog.
    expect([...category().options].map(option => option.textContent)).toEqual(['All categories', 'Audio', 'Camera'])
    expect(new URLSearchParams(window.location.search).get('available')).toBe('true')
  })

  it('TS-16-04 [RED]: a reload with URL parameters restores the controls and the filtered results', async () => {
    window.history.replaceState(null, '', '/dashboard?q=field&category=audio&available=true')
    render(<App />)
    await vi.waitFor(() => expect(shown()).toEqual(['KL-MIC-001']))
    expect(search().value).toBe('field')
    expect(category().value).toBe('Audio')
    expect(availability().value).toBe('true')
    expect(queries).toContain('?q=field&category=audio&available=true')
  })

  it('TS-16-04 [RED]: invalid URL parameters are ignored, never sent', async () => {
    window.history.replaceState(null, '', '/dashboard?available=yes&foo=1&q=' + 'x'.repeat(81))
    render(<App />)
    await vi.waitFor(() => expect(shown()).toHaveLength(3))
    expect(queries.every(query => query === '')).toBe(true)
    expect(availability().value).toBe('')
  })

  it('TS-16-04 [RED]: no match shows the empty message with Clear filters, which restores the full catalog and URL', async () => {
    render(<App />)
    await vi.waitFor(() => expect(shown()).toHaveLength(3))
    await userEvent.type(search(), 'zzz')
    expect(await within(catalog()).findByText('No equipment matches these filters.')).toBeTruthy()
    expect(shown()).toEqual([])
    await userEvent.click(within(catalog()).getByRole('button', { name: 'Clear filters' }))
    await vi.waitFor(() => expect(shown()).toHaveLength(3))
    expect(search().value).toBe('')
    expect(window.location.search).toBe('')
    expect(within(catalog()).queryByText('No equipment matches these filters.')).toBeNull()
  })

  it('TS-16-04 [RED]: a late response for an older query never overwrites newer results', async () => {
    render(<App />)
    await vi.waitFor(() => expect(shown()).toHaveLength(3))
    hold.mirror = undefined
    await userEvent.type(search(), 'mirror')
    await vi.waitFor(() => expect(queries).toContain('?q=mirror'))
    await userEvent.clear(search())
    await userEvent.type(search(), 'mic')
    await vi.waitFor(() => expect(shown()).toEqual(['KL-MIC-001']))
    hold.mirror!()
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(shown()).toEqual(['KL-MIC-001'])
    expect(search().value).toBe('mic')
  })

  it('TS-16-04 [RED] (PR #133 review suggestion 1): while a newer read is in flight the previous cards stay, marked busy, with no loading flash', async () => {
    render(<App />)
    await vi.waitFor(() => expect(shown()).toHaveLength(3))
    hold.mic = undefined
    await userEvent.type(search(), 'mic')
    await vi.waitFor(() => expect(queries).toContain('?q=mic'))
    expect(shown()).toEqual(['KL-CAM-001', 'KL-CAM-002', 'KL-MIC-001'])
    expect(catalog().getAttribute('aria-busy')).toBe('true')
    expect(within(catalog()).queryByText('Loading equipment…')).toBeNull()
    hold.mic!()
    await vi.waitFor(() => expect(shown()).toEqual(['KL-MIC-001']))
    expect(catalog().getAttribute('aria-busy')).toBe('false')
    // A further query keeps the filtered cards (not the full catalog) on screen until its answer arrives.
    hold.field = undefined
    await userEvent.clear(search())
    await userEvent.type(search(), 'field')
    await vi.waitFor(() => expect(queries).toContain('?q=field'))
    expect(shown()).toEqual(['KL-MIC-001'])
    expect(catalog().getAttribute('aria-busy')).toBe('true')
    hold.field!()
    await vi.waitFor(() => expect(shown()).toEqual(['KL-CAM-002', 'KL-MIC-001']))
  })
})
