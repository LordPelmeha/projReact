import { REGIONS } from '../utils/regions.js'

export default function RegionFilter({ value, onChange }) {
  return (
    <select
      className="region-filter"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Фильтр по региону"
    >
      {REGIONS.map((r) => (
        <option key={r.value} value={r.value}>
          {r.label}
        </option>
      ))}
    </select>
  )
}
