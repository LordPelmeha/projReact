import { useEffect, useState } from 'react'
import { formatPopulation, formatArea, getCurrencies, getLanguages, getNeighbors } from '../utils/format.js'

export default function CountryModal({ country, all, onClose }) {
  const [usePng, setUsePng] = useState(false)

  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  if (!country) return null

  const name = country.name?.common ?? ''
  const capital = country.capital?.[0] ?? '—'
  const population = formatPopulation(country.population ?? 0)
  const area = formatArea(country.area ?? 0)
  const currencies = getCurrencies(country)
  const languages = getLanguages(country)
  const neighbors = getNeighbors(country, all)
  const flagSrc = usePng ? country.flags?.png : country.flags?.svg

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть">
          ×
        </button>
        <img
          className="modal-flag"
          src={flagSrc}
          alt={name}
          onError={() => setUsePng(true)}
        />
        <h2 className="modal-title">{name}</h2>
        <dl className="modal-details">
          <div>
            <dt>Столица</dt>
            <dd>{capital}</dd>
          </div>
          <div>
            <dt>Население</dt>
            <dd>{population}</dd>
          </div>
          <div>
            <dt>Площадь</dt>
            <dd>{area}</dd>
          </div>
          <div>
            <dt>Регион</dt>
            <dd>{country.region ?? '—'}</dd>
          </div>
          <div>
            <dt>Субрегион</dt>
            <dd>{country.subregion ?? '—'}</dd>
          </div>
          <div>
            <dt>Валюта</dt>
            <dd>
              {currencies.length
                ? currencies.map((c) => `${c.symbol} ${c.code} (${c.name})`.trim()).join(', ')
                : '—'}
            </dd>
          </div>
          <div>
            <dt>Языки</dt>
            <dd>{languages.length ? languages.join(', ') : '—'}</dd>
          </div>
          <div>
            <dt>Часовые пояса</dt>
            <dd>{country.timezones?.length ? country.timezones.join(', ') : '—'}</dd>
          </div>
          <div>
            <dt>Соседние страны</dt>
            <dd>{neighbors.length ? neighbors.join(', ') : '—'}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
