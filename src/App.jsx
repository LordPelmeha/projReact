import { useCallback, useMemo, useState } from 'react'
import { useCountries } from './hooks/useCountries.js'
import { matchesRegion } from './utils/regions.js'
import CountryCard from './components/CountryCard.jsx'
import CountryModal from './components/CountryModal.jsx'
import SearchBar from './components/SearchBar.jsx'
import RegionFilter from './components/RegionFilter.jsx'
import Pagination from './components/Pagination.jsx'
import Loader from './components/Loader.jsx'
import ErrorState from './components/ErrorState.jsx'
import GeoDashboard from './components/GeoDashboard.jsx'          // ← НОВОЕ
import './App.css'

const PAGE_SIZE = 24

export default function App() {
  const { countries, loading, error, warning, retry } = useCountries()
  const [view, setView] = useState('cards')                      // ← НОВОЕ: 'cards' | 'analytics'
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState('all')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = countries.filter((c) => {
      const name = c.name?.common ?? ''
      const matchesQuery = q === '' || name.toLowerCase().includes(q)
      return matchesQuery && matchesRegion(c, region)
    })
    list.sort((a, b) =>
      (a.name?.common ?? '').localeCompare(b.name?.common ?? '', 'ru'),
    )
    return list
  }, [countries, query, region])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, currentPage])

  const handleClose = useCallback(() => setSelected(null), [])

  if (loading) return <Loader />
  if (error) return <ErrorState message={error} onRetry={retry} />

  return (
    <div className="app">
      <header className="app-header">
        <h1>Путеводитель по странам</h1>
        {/* ← НОВОЕ: переключатель вкладок */}
        <div className="view-tabs" role="tablist" aria-label="Раздел">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'cards'}
            className={view === 'cards' ? 'is-active' : ''}
            onClick={() => setView('cards')}
          >
            Каталог
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'analytics'}
            className={view === 'analytics' ? 'is-active' : ''}
            onClick={() => setView('analytics')}
          >
            Аналитика
          </button>
        </div>
        {warning && <div className="warning">{warning}</div>}
      </header>

      {view === 'analytics' ? (                                  /* ← НОВОЕ */
        <GeoDashboard
          countries={countries}
          title="Гео-аналитика"
          subtitle="Все графики пересчитываются от одного фильтра"
        />
      ) : (
        <>
          <div className="toolbar">
            <SearchBar value={query} onChange={(v) => { setQuery(v); setPage(1) }} />
            <RegionFilter value={region} onChange={(v) => { setRegion(v); setPage(1) }} />
          </div>
          {filtered.length === 0 ? (
            <div className="empty">Ничего не найдено</div>
          ) : (
            <>
              <div className="grid">
                {pageItems.map((c) => (
                  <CountryCard key={c.cca3} country={c} onOpen={setSelected} />
                ))}
              </div>
              <Pagination page={currentPage} totalPages={totalPages} onChange={setPage} />
            </>
          )}
          {selected && (
            <CountryModal country={selected} all={countries} onClose={handleClose} />
          )}
        </>
      )}
    </div>
  )
}
