import { useEffect, useState } from 'react'

const CACHE_KEY = 'countries_cache'
const TTL = 24 * 60 * 60 * 1000
const API_URL = 'https://countries.dev/countries'

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.data)) return null
    return parsed
  } catch {
    return null
  }
}

function writeCache(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ data, timestamp: Date.now() }))
  } catch {
    // ignore storage errors
  }
}

function normalize(country) {
  const currencies = {}
  for (const cur of country.currencies || []) {
    if (cur && cur.code) currencies[cur.code] = { name: cur.name ?? cur.code, symbol: cur.symbol ?? '' }
  }
  const languages = {}
  for (const lang of country.languages || []) {
    const key = lang?.iso639_1 || lang?.name || Math.random().toString(36)
    if (lang?.name) languages[key] = lang.name
  }
  return {
    name: { common: country.name ?? '', official: country.nativeName ?? country.name ?? '' },
    cca3: country.alpha3Code ?? country.alpha2Code ?? '',
    capital: country.capital ? [country.capital] : [],
    population: country.population ?? 0,
    currencies,
    region: country.region ?? '',
    subregion: country.subregion ?? '',
    languages,
    borders: country.borders ?? [],
    timezones: country.timezones ?? [],
    area: typeof country.area === 'number' ? country.area : 0,
    flags: { svg: country.flags?.svg ?? '', png: country.flags?.png ?? '' },
    numeric: country.numericCode != null
      ? String(country.numericCode).padStart(3, '0')
      : null,
    density: typeof country.populationDensity === 'number'
      ? country.populationDensity
      : (country.area > 0 ? country.population / country.area : null),
    flagEmoji: country.flag ?? '',
  }
}

export function useCountries() {
  const [countries, setCountries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [warning, setWarning] = useState(null)
  const [retryTick, setRetryTick] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      setWarning(null)

      const cache = readCache()
      const fresh = cache && Date.now() - cache.timestamp < TTL

      if (fresh) {
        setCountries(cache.data)
        setLoading(false)
        return
      }

      try {
        const res = await fetch(API_URL, { signal: controller.signal })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        if (cancelled) return
        const normalized = (Array.isArray(data) ? data : []).map(normalize)
        setCountries(normalized)
        writeCache(normalized)
        setLoading(false)
      } catch (err) {
        if (cancelled || controller.signal.aborted) return
        if (cache) {
          setCountries(cache.data)
          setWarning('Не удалось обновить данные. Показаны сохранённые.')
          setLoading(false)
        } else {
          setError(err?.message || 'Не удалось загрузить данные')
          setLoading(false)
        }
      }
    }

    load()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [retryTick])

  function retry() {
    setRetryTick((t) => t + 1)
  }

  return { countries, loading, error, warning, retry }
}
