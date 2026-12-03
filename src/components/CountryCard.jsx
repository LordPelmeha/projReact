import { useState } from 'react'
import { formatPopulation } from '../utils/format.js'

export default function CountryCard({ country, onOpen }) {
  const [usePng, setUsePng] = useState(false)
  const flagSrc = usePng ? country.flags?.png : country.flags?.svg
  const name = country.name?.common ?? ''
  const capital = country.capital?.[0] ?? '—'
  const population = formatPopulation(country.population ?? 0)
  const currencies = country.currencies
    ? Object.entries(country.currencies)
        .map(([code, info]) => `${info?.symbol ?? ''} ${code}`.trim())
        .join(', ')
    : '—'

  return (
    <button type="button" className="country-card" onClick={() => onOpen(country)}>
      <img
        className="flag"
        src={flagSrc}
        alt={name}
        onError={() => setUsePng(true)}
      />
      <h3 className="country-name">{name}</h3>
      <div className="country-meta">
        <div>
          <span className="label">Столица:</span> {capital}
        </div>
        <div>
          <span className="label">Население:</span> {population}
        </div>
        <div>
          <span className="label">Валюта:</span> {currencies || '—'}
        </div>
      </div>
    </button>
  )
}
