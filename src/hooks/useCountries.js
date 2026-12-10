import { useQuery } from '@tanstack/react-query'

const API_URL = 'https://countries.dev/countries'
const TTL = 24 * 60 * 60 * 1000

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
  const query = useQuery({
    queryKey: ['countries'],
    queryFn: async ({ signal }) => {
      const res = await fetch(API_URL, { signal })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      return (Array.isArray(data) ? data : []).map(normalize)
    },
    staleTime: TTL,
    gcTime: 7 * 24 * 60 * 60 * 1000,
    retry: 0,
  })

  const countries = query.data ?? []
  const loading = query.isLoading
  const error = query.isError && !query.data
    ? (query.error?.message || 'Не удалось загрузить данные')
    : null
  const warning = query.isError && !!query.data
    ? 'Не удалось обновить данные. Показаны сохранённые.'
    : null

  return { countries, loading, error, warning, retry: () => query.refetch() }
}