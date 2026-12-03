export const REGIONS = [
  { value: 'all', label: 'Все регионы' },
  { value: 'Africa', label: 'Африка' },
  { value: 'Americas', label: 'Америка' },
  { value: 'Asia', label: 'Азия' },
  { value: 'Europe', label: 'Европа' },
  { value: 'Oceania', label: 'Океания' },
  { value: 'Antarctic', label: 'Антарктика' },
]

export function matchesRegion(country, region) {
  if (region === 'all') return true
  return country.region === region
}
