const BASE = 'https://api.worldbank.org/v2'

export async function fetchWorldBank(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data) || data.length < 2 || !Array.isArray(data[1])) {
    const msg = data?.[0]?.message?.[0]?.value ?? 'неожиданный формат'
    throw new Error(`World Bank: ${msg}`)
  }
  const meta = data[0] || {}
  const rows = data[1]
  if (rows === null) return { meta, rows: [] }
  if (meta.total === 0) return { meta, rows: [] }
  return { meta, rows }
}

export function worldPopulationUrl(year) {
  return `${BASE}/country/all/indicator/SP.POP.TOTL?format=json&date=${year}&per_page=400`
}

export function countryHistoryUrl(cca3) {
  return `${BASE}/country/${cca3}/indicator/SP.POP.TOTL?format=json&date=2000:2024&per_page=100`
}

export function filterAggregates(rows, cca3Set) {
  const out = []
  for (const r of rows) {
    if (!r || !r.countryiso3code) continue
    if (!cca3Set.has(r.countryiso3code)) continue
    out.push(r)
  }
  return out
}