export default function SearchBar({ value, onChange }) {
  return (
    <input
      type="search"
      className="search-bar"
      placeholder="Поиск по названию страны..."
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label="Поиск по названию страны"
    />
  )
}
