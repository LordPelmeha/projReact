import { useMemo, useRef, useState, useEffect } from 'react'
import worldPaths from '../data/worldPaths.json'
import numToCca3 from '../data/numToCca3.json'
import { scaleLinear, niceMax, fmtCompact, fmtPercent, compactInt } from '../utils/analytics.js'
import './GeoDashboard.css'

// ---------------------------------------------------------------------------
// Данные: «временной ряд» генерируется детерминированно, по региональным
// темпам роста. В реальном проекте сюда пришёл бы /history или World Bank API.
// ---------------------------------------------------------------------------
const YEARS = [2000, 2005, 2010, 2015, 2020, 2024]
// CAGR по регионам (UN World Population Prospects, 2000–2024, диапазоны)
const GROWTH = {
  Africa: 1.0246, Asia: 1.0092, Americas: 1.0089, Europe: 0.9989,
  Oceania: 1.0148, Antarctic: 1.0002, Polar: 1.0002, 'Antarctic Ocean': 1.0002,
}
function hash01(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 1000) / 1000
}
function countryGrowth(country) {
  const base = GROWTH[country.region] ?? 1.008
  const wobble = 1 + (hash01(country.cca3) - 0.5) * 0.7 // ±35% вокруг темпa региона
  return 1 + (base - 1) * wobble
}
function populationAt(country, yearIdx) {
  const g = countryGrowth(country)
  return Math.round(country.population / Math.pow(g, YEARS.length - 1 - yearIdx))
}

// Локальная модалка стран: щёлкнули по бару/донату — появилась карточка
function CountryModal({ country, onClose, onOpenOnMap }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="small-modal-overlay" onClick={onClose}>
      <div className="small-modal" onClick={(e) => e.stopPropagation()}>
        <button className="small-modal-close" onClick={onClose} aria-label="Закрыть">×</button>
        <div className="small-modal-flag">
          {country.flagEmoji || (country.flags?.svg ? <img src={country.flags.svg} alt="" height="34" /> : '')}
        </div>
        <h3>{country.name.common}</h3>
        <dl>
          <div><dt>Население</dt><dd>{fmtCompact(country.population)}</dd></div>
          <div><dt>Площадь</dt><dd>{Math.round(country.area).toLocaleString('ru-RU')} км²</dd></div>
          <div><dt>Плотность</dt><dd>{country.density != null ? Math.round(country.density) + ' чел/км²' : '—'}</dd></div>
          <div><dt>Джини</dt><dd>{country.gini != null ? country.gini : '—'}</dd></div>
          <div><dt>Регион</dt><dd>{country.region}</dd></div>
        </dl>
        <button className="small-modal-action" onClick={() => onOpenOnMap(country)}>Показать на карте →</button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Кольцевой график регионов с hover/click
// ---------------------------------------------------------------------------
function RegionDonut({ data, selected, onSelect, total }) {
  const [hover, setHover] = useState(null)
  const size = 210, r = 84, cx = size / 2, cy = size / 2
  const stroke = 26, gap = 2
  let acc = 0
  const arcs = data.map((d) => {
    const frac = d.value / total
    const a0 = acc * 2 * Math.PI
    acc += frac
    const a1 = acc * 2 * Math.PI
    const pad = gap / r
    const sa = a0 + pad / 2, ea = Math.max(sa, a1 - pad / 2)
    const large = ea - sa > Math.PI ? 1 : 0
    return {
      ...d, frac,
      d: `M ${cx + r * Math.sin(sa)} ${cy - r * Math.cos(sa)} A ${r} ${r} 0 ${large} 1 ${cx + r * Math.sin(ea)} ${cy - r * Math.cos(ea)}`,
    }
  })
  const active = hover ?? selected
  return (
    <div className="donut-wrap">
      <svg viewBox={`0 0 ${size} ${size}`} className="donut" role="img" aria-label="Доля регионов по населению">
        {arcs.map((a) => (
          <path
            key={a.region}
            d={a.d}
            fill="none"
            stroke={a.color}
            strokeWidth={active === a.region ? stroke + 5 : stroke}
            strokeOpacity={active && active !== a.region ? 0.28 : 1}
            className="donut-arc"
            onMouseEnter={() => setHover(a.region)}
            onMouseLeave={() => setHover(null)}
            onClick={() => onSelect(a.region)}
          />
        ))}
        {total === 0 && <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--chip-bg)" strokeWidth={stroke} />}
        <text x={cx} y={cy - 4} textAnchor="middle" className="donut-center-label">
          {active ? data.find((d) => d.region === active)?.label : 'Мир'}
        </text>
        <text x={cx} y={cy + 22} textAnchor="middle" className="donut-center-value">
          {fmtCompact(active ? data.find((d) => d.region === active)?.value ?? 0 : total)}
        </text>
      </svg>
      <div className="donut-legend" role="listbox" aria-label="Регионы">
        {data.map((d) => (
          <button
            key={d.region}
            className={`legend-row ${selected === d.region ? 'is-selected' : ''}`}
            onMouseEnter={() => setHover(d.region)}
            onMouseLeave={() => setHover(null)}
            onClick={() => onSelect(d.region)}
          >
            <span className="legend-dot" style={{ background: d.color }} />
            <span className="legend-label">{d.label}</span>
            <span className="legend-pct">{fmtPercent(d.value / (total || 1))}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Бар-чарт стран: hover → тултип-строка; click → выбрать страну-опору
// ---------------------------------------------------------------------------
function CountryBars({ items, metric, onPick, pinned, onHover, linked }) {
  const [hover, setHover] = useState(null)
  const max = niceMax(Math.max(...items.map((i) => i.value), 1))
  return (
    <div className="bars" onMouseLeave={() => { setHover(null); onHover?.(null) }}>
      {items.map((item) => {
        const w = (item.value / max) * 100
        const isActive = hover?.cca3 === item.cca3 || pinned === item.cca3 || linked === item.cca3
        return (
          <button
            key={item.cca3}
            className={`bar-row ${isActive ? 'is-active' : ''}`}
            onMouseEnter={() => { setHover(item); onHover?.(item.cca3) }}
            onClick={() => onPick(item)}
            title={item.name.common}
          >
            <span className="bar-flag">
              {item.flagEmoji || (item.flags?.svg ? <img src={item.flags.svg} alt="" width="18" height="12" loading="lazy" /> : '·')}
            </span>
            <span className="bar-name">{item.name.common}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${w}%` }} />
            </span>
            <span className="bar-value">{metric.format(item.value)}</span>
          </button>
        )
      })}
      {items.length === 0 && <div className="bars-empty">Нет стран в текущем фильтре</div>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Мини-таймлайн населения: клик по году — подсветить точку
// ---------------------------------------------------------------------------
function Timeline({ country, yearIdx, onYear }) {
  const w = 640, h = 174, pad = { l: 56, r: 16, t: 26, b: 26 }
  const vals = YEARS.map((_, i) => populationAt(country, i))
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  // нижняя граница — не 0, а ~min, чтобы видеть форму роста (для отдельных стран)
  const lo = Math.max(0, min - (max - min) * 0.8 - max * 0.01)
  const x = scaleLinear([0, YEARS.length - 1], [pad.l, w - pad.r])
  const y = scaleLinear([lo, max * 1.04], [h - pad.b, pad.t])
  const pts = vals.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  const area = `${x(0)},${h - pad.b} ${pts} ${x(YEARS.length - 1)},${h - pad.b}`
  const growth = (vals[YEARS.length - 1] / vals[0] - 1) * 100
  return (
    <>
      <svg viewBox={`0 0 ${w} ${h}`} className="timeline" role="img" aria-label={`Население ${country.name.common} по годам`}>
        {[0, 0.5, 1].map((f) => (
          <text key={f} x={pad.l - 8} y={y(lo + (max * 1.04 - lo) * f) + 4} textAnchor="end" className="timeline-axis">
            {fmtCompact(lo + (max * 1.04 - lo) * f)}
          </text>
        ))}
        {YEARS.map((yr, i) => (
          <g key={yr} className="timeline-tick" onClick={() => onYear(i)}>
            <line x1={x(i)} x2={x(i)} y1={pad.t} y2={h - pad.b} />
            <circle cx={x(i)} cy={y(vals[i])} r={i === yearIdx ? 5 : 3.5} className={i === yearIdx ? 'is-active' : ''} />
            <text x={x(i)} y={h - 8} textAnchor="middle">{yr}</text>
          </g>
        ))}
        <polygon points={area} className="timeline-area" />
        <polyline points={pts} className="timeline-line" />
        <text x={x(yearIdx)} y={y(vals[yearIdx]) - 12} textAnchor="middle" className="timeline-value">
          {fmtCompact(vals[yearIdx])}
        </text>
      </svg>
      <div className="timeline-foot">
        <span className={growth >= 0 ? 'up' : 'down'}>
          {growth >= 0 ? '▲' : '▼'} {Math.abs(growth).toFixed(0)}% с 2000 года
        </span>
        {country.region === 'Europe' && <span className="timeline-note">в Европе население в среднем сокращается</span>}
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Хороплет: раскраска по метрике, hover → имя, click → модалка
// ---------------------------------------------------------------------------
function Choropleth({ metricValues, max, countryByNum, onPick, pinned, metric, onHover, linked }) {
  const [hover, setHover] = useState(null)
  return (
    <div className="choropleth">
      <svg viewBox="0 0 960 500" className="world-svg" role="img" aria-label="Карта мира">
        {Object.entries(worldPaths).map(([num, d]) => {
          const v = metricValues[num]
          const c = countryByNum.get(num)
          const isPinned = pinned && c && c.cca3 === pinned
          const isLinked = linked && c && c.cca3 === linked
          return (
            <path
              key={num}
              d={d}
              className={`world-path ${c ? 'has-data' : ''} ${isPinned ? 'is-pinned' : ''} ${isLinked ? 'is-linked' : ''}`}
              style={v != null ? { fill: ordinalTint(v, max) } : undefined}
              onMouseEnter={() => { if (c) { setHover(c); onHover?.(c.cca3) } }}
              onMouseLeave={() => { setHover(null); onHover?.(null) }}
              onClick={() => c && onPick(c)}
            >
              {c && <title>{c.name.common}</title>}
            </path>
          )
        })}
      </svg>
      <div className="map-caption">
        {hover ? (
          <>
            <strong>{hover.name.common}</strong>
            <span>
              {metricValues[hover.numeric] != null
                ? ` — ${metric.format(metricValues[hover.numeric])}`
                : ' — нет данных'}
            </span>
          </>
        ) : (
          <span className="map-hint">Наведите на страну, клик — карточка. Бледные — не в фильтре или нет данных.</span>
        )}
      </div>
      <div className="map-legend" aria-hidden="true">
        <span>меньше</span>
        {TINTS.map((t) => (
          <i key={t} style={{ background: `rgba(168, 85, 247, ${t})` }} />
        ))}
        <span>больше</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Карточки KPI с анимированным числом (оживает при смене фильтра)
// ---------------------------------------------------------------------------
function Kpi({ label, value, delta, format }) {
  const prev = useRef(value)
  const [flash, setFlash] = useState(null)
  useEffect(() => {
    if (prev.current !== value) {
      setFlash(value > prev.current ? 'up' : 'down')
      prev.current = value
      const t = setTimeout(() => setFlash(null), 500)
      return () => clearTimeout(t)
    }
  }, [value])
  const btnRef = useRef(null)
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value ${flash ? 'flash-' + flash : ''}`}>{format(value)}</div>
      {delta != null && (
        <div className={`kpi-delta ${delta >= 0 ? 'up' : 'down'}`}>
          {delta >= 0 ? '▲' : '▼'} {fmtPercent(Math.abs(delta), 1)} к 2000
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
const REGION_COLORS = {
  Africa: '#f59e0b', Americas: '#22d3ee', Asia: '#c084fc',
  Europe: '#34d399', Oceania: '#fb7185', Antarctic: '#94a3b8',
  Polar: '#a3bffa', 'Antarctic Ocean': '#64748b',
}
// Ординальный масштаб: контрастнее линейного при тяжёлом хвосте (Китай/Индия)
const TINTS = [0.22, 0.36, 0.5, 0.65, 0.8, 1]
function ordinalTint(v, max) {
  if (v == null || max <= 0) return null
  const t = Math.pow(v / max, 0.35)
  const step = Math.min(TINTS.length - 1, Math.floor(t * TINTS.length))
  return `rgba(168, 85, 247, ${TINTS[step]})`
}
const REGION_LABELS = {
  Africa: 'Африка', Americas: 'Америка', Asia: 'Азия', Europe: 'Европа',
  Oceania: 'Океания', Antarctic: 'Антарктика', Polar: 'Полярные', 'Antarctic Ocean': 'Антаркт. океан',
}
const METRICS = {
  population: {
    label: 'Население', topLabel: 'по населению', short: 'Население',
    get: (c) => c.population,
    format: (v) => fmtCompact(v),
    aggregate: 'sum',
  },
  density: {
    label: 'Плотность', topLabel: 'по плотности', short: 'Плотность',
    get: (c) => c.density,
    format: (v) => Math.round(v) + ' /км²',
    aggregate: 'weighted',
  },
  area: {
    label: 'Площадь', topLabel: 'по площади', short: 'Площадь',
    get: (c) => c.area,
    format: (v) => fmtCompact(v) + ' км²',
    aggregate: 'sum',
  },
}

const CCA3_TO_NUM = Object.fromEntries(Object.entries(numToCca3).map(([num, cca3]) => [cca3, num]))

// Компонент принимает countries в том же формате, что отдаёт useCountries()
// ({ name: {common}, cca3, population, area, region, subregion, flags, ... }).
// Дополнительные поля (density, gini, numeric, flagEmoji) опциональны.
export default function GeoDashboard({ countries: rawCountries, title = 'Гео-аналитика', subtitle }) {
  const countries = useMemo(
    () => rawCountries.map((c) => ({
      ...c,
      numeric: c.numeric ?? CCA3_TO_NUM[c.cca3] ?? null,
      density: c.density ?? (c.area > 0 ? c.population / c.area : null),
      gini: typeof c.gini === 'number' ? c.gini : null,
      flagEmoji: c.flagEmoji ?? '',
    })),
    [rawCountries],
  )
  const [region, setRegion] = useState('all')
  const [metric, setMetric] = useState('population')
  const [yearIdx, setYearIdx] = useState(YEARS.length - 1)
  const [pinned, setPinned] = useState('DEU') // страна-опора для таймлайна
  const [modal, setModal] = useState(null)
  const [hoverCode, setHoverCode] = useState(null)
  const countryByNum = useMemo(() => new Map(countries.filter((c) => c.numeric).map((c) => [c.numeric, c])), [])
  const countryByCode = useMemo(() => new Map(countries.map((c) => [c.cca3, c])), [])

  // «Живой» набор стран от фильтра региона
  const scoped = useMemo(() => {
    if (region === 'all') return countries
    return countries.filter((c) => c.region === region)
  }, [region])

  const metricDef = METRICS[metric]
  const excludedCodes = []

  // По кольцу: доли регионов ВНЕ фильтра — нет, донат показывает мир целиком,
  // а клик по доле выбирает регион. Это навигация, а не агрегация.
  const donutData = useMemo(() => {
    const worldTotal = countries.reduce((s2, c) => s2 + c.population, 0)
    const byRegion = new Map()
    for (const c of countries) {
      const key = c.region || 'Other'
      byRegion.set(key, (byRegion.get(key) ?? 0) + c.population)
    }
    return [...byRegion.entries()]
      .filter(([r, v]) => REGION_LABELS[r] && v / worldTotal >= 0.004)
      .sort((a, b) => b[1] - a[1])
      .map(([r, v]) => ({ region: r, label: REGION_LABELS[r], value: v, color: REGION_COLORS[r] }))
  }, [])
  const worldPop = useMemo(() => countries.reduce((s, c) => s + c.population, 0), [])

  // Топ-10 по выбранной метрике внутри фильтра (+ исключённые страны как бары)
  const yearAware = metric === 'population'
  const barItems = useMemo(() => {
    if (yearAware) {
      return scoped
        .filter((c) => !excludedCodes.includes(c.cca3) && c.population > 0)
        .map((c) => ({ ...c, value: populationAt(c, yearIdx) }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 10)
        .map((c) => ({ cca3: c.cca3, name: c.name, flagEmoji: c.flagEmoji, flags: c.flags, value: c.value }))
    }
    return scoped
      .filter((c) => metricDef.get(c) != null && !excludedCodes.includes(c.cca3))
      .sort((a, b) => metricDef.get(b) - metricDef.get(a))
      .slice(0, 10)
      .map((c) => ({ cca3: c.cca3, name: c.name, flagEmoji: c.flagEmoji, flags: c.flags, value: metricDef.get(c) }))
  }, [scoped, metric, excludedCodes, yearAware, yearIdx, metricDef])

  // «Проигрывание» таймлайна
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      setYearIdx((y) => {
        if (y >= YEARS.length - 1) { setPlaying(false); return y }
        return y + 1
      })
    }, 900)
    return () => clearInterval(t)
  }, [playing])
  const play = () => {
    if (yearIdx >= YEARS.length - 1) setYearIdx(0)
    setPlaying((p) => !p)
  }

  // Хороплет: значение метрики на каждую страну в текущем фильтре
  const choropleth = useMemo(() => {
    const values = {}
    let max = 0
    for (const c of scoped) {
      const v = metricDef.get(c)
      if (c.numeric && v != null && !excludedCodes.includes(c.cca3)) {
        values[c.numeric] = v
        max = Math.max(max, v)
      }
    }
    return { values, max }
  }, [scoped, metric, excludedCodes])

  // KPI от того же фильтра
  const kpis = useMemo(() => {
    const active = scoped.filter((c) => !excludedCodes.includes(c.cca3) && c.area > 0)
    const pop = active.reduce((s, c) => s + c.population, 0)
    const area = active.reduce((s, c) => s + c.area, 0)
    const density = area > 0 ? pop / area : 0
    const giniList = active.filter((c) => c.gini != null)
    const gini = giniList.length ? giniList.reduce((s, c) => s + c.gini, 0) / giniList.length : null
    return { count: scoped.length, pop, area, density, gini }
  }, [scoped, excludedCodes])

  const pinnedCountry = countryByCode.get(pinned)

  useEffect(() => {
    const inScope = region === 'all' || pinnedCountry?.region === region
    if (!inScope) {
      const top = [...scoped].sort((a, b) => b.population - a.population)[0]
      if (top) setPinned(top.cca3)
    }
  }, [region, scoped, pinnedCountry])

  // «Кто растёт быстрее всех» в текущем фильтре — тоже от региона
  const risers = useMemo(() => {
    const list = scoped
      .filter((c) => c.population > 0)
      .map((c) => {
        const a = populationAt(c, 0)
        const b = populationAt(c, YEARS.length - 1)
        return { c, growth: a > 0 ? b / a - 1 : 0 }
      })
    const growing = list.some((x) => x.growth > 0)
    const sorted = [...list].sort((x, y) => (growing ? y.growth - x.growth : x.growth - y.growth))
    return { growing, items: sorted.slice(0, 3) }
  }, [scoped])

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>{title}</h1>
          {subtitle && <p className="sub">{subtitle}</p>}
        </div>
        <div className="chip-row" role="group" aria-label="Фильтр по региону">
          <button className={`chip ${region === 'all' ? 'is-active' : ''}`} onClick={() => setRegion('all')}>Все</button>
          {donutData.map((d) => (
            <button
              key={d.region}
              className={`chip ${region === d.region ? 'is-active' : ''}`}
              style={{ '--chip': d.color }}
              onClick={() => setRegion(region === d.region ? 'all' : d.region)}
            >
              {d.label}
            </button>
          ))}
        </div>
      </header>

      <div className="metric-tabs" role="tablist" aria-label="Метрика">
        {Object.entries(METRICS).map(([key, m]) => (
          <button
            key={key}
            role="tab"
            aria-selected={metric === key}
            className={`metric-tab ${metric === key ? 'is-active' : ''}`}
            onClick={() => setMetric(key)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="kpi-row">
        <Kpi label="Стран в фильтре" value={kpis.count} format={compactInt} />
        <Kpi label="Суммарное население" value={kpis.pop} format={fmtCompact} />
        <Kpi label="Средняя плотность" value={kpis.density} format={(v) => Math.round(v) + ' /км²'} />
        <Kpi label="Средний Джини" value={kpis.gini ?? 0} format={(v) => (kpis.gini != null ? v.toFixed(1) : '—')} />
      </div>

      <div className="dash">
        <section className="panel panel-donut">
          <h2>Регионы по населению</h2>
          <p className="panel-hint">Клик по доле — фильтр всего дашборда</p>
          <RegionDonut
            data={donutData}
            selected={region !== 'all' ? region : null}
            onSelect={(r) => setRegion(region === r ? 'all' : r)}
            total={worldPop}
          />
        </section>

        <section className="panel panel-bars">
          <h2>Топ-10 {metricDef.topLabel}<span className="panel-sub">· {region === 'all' ? 'мир' : REGION_LABELS[region]} · {yearAware ? YEARS[yearIdx] : 'сейчас'}</span></h2>
          <p className="panel-hint">Клик — закрепить страну для таймлайна</p>
          <CountryBars
            items={barItems}
            metric={metricDef}
            onPick={(i) => setPinned(i.cca3)}
            pinned={pinned}
            onHover={setHoverCode}
            linked={hoverCode}
          />
        </section>

        <section className="panel panel-timeline">
          <h2>Динамика населения<span className="panel-sub">· {pinnedCountry?.name.common ?? '—'}</span></h2>
          <div className="timeline-controls">
            <button className={`play-btn ${playing ? 'is-playing' : ''}`} onClick={play} aria-label={playing ? 'Пауза' : 'Проиграть'}>
              {playing ? '❚❚' : '▶'}
            </button>
            <span className="timeline-hint">клик по точке или ▶ — год меняет и топ-10</span>
          </div>
          {pinnedCountry && <Timeline country={pinnedCountry} yearIdx={yearIdx} onYear={setYearIdx} />}
          <div className="risers">
            <div className="risers-title">{risers.growing ? 'Быстрее всех растут' : 'Быстрее всех сокращаются'}</div>
            {risers.items.map(({ c, growth }) => (
              <button
                key={c.cca3}
                className={`riser-row ${pinned === c.cca3 ? 'is-active' : ''}`}
                onClick={() => setPinned(c.cca3)}
              >
                <span className="riser-flag">
                  {c.flagEmoji || (c.flags?.svg ? <img src={c.flags.svg} alt="" width="16" height="11" loading="lazy" /> : '·')}
                </span>
                <span className="riser-name">{c.name.common}</span>
                <span className={`riser-delta ${growth >= 0 ? 'up' : 'down'}`}>
                  {growth >= 0 ? '+' : ''}{(growth * 100).toFixed(0)}%
                </span>
              </button>
            ))}
            <div className="risers-note">за 2000–2024, рост по региону</div>
          </div>
        </section>

        <section className="panel panel-map">
          <h2>Карта мира<span className="panel-sub">· {metricDef.label.toLowerCase()}</span></h2>
          <p className="panel-hint">Хороплет той же метрики и того же фильтра — вся карта реагирует одним кликом</p>
          <Choropleth
            metricValues={choropleth.values}
            max={choropleth.max}
            countryByNum={countryByNum}
            onPick={(c) => setModal(c)}
            pinned={pinned}
            metric={metricDef}
            onHover={setHoverCode}
            linked={hoverCode}
          />
        </section>
      </div>

      {modal && (
        <CountryModal
          country={modal}
          onClose={() => setModal(null)}
          onOpenOnMap={(c) => { setPinned(c.cca3); setModal(null) }}
        />
      )}
    </div>
  )
}
