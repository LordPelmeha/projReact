export function formatPopulation(n) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(n)
}

export function formatArea(n) {
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(n)} км²`
}

export function getCurrencies(country) {
  const currencies = country.currencies
  if (!currencies) return []
  return Object.entries(currencies).map(([code, info]) => ({
    code,
    name: info?.name ?? code,
    symbol: info?.symbol ?? '',
  }))
}

export function getLanguages(country) {
  const langs = country.languages
  if (!langs) return []
  return Object.values(langs)
}

export function getNeighbors(country, all) {
  if (!country.borders || !Array.isArray(country.borders)) return []
  const byCode = new Map(all.map((c) => [c.cca3, c]))
  return country.borders
    .map((code) => byCode.get(code)?.name?.common)
    .filter(Boolean)
}
