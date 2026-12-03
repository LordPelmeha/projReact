// Небольшие хелперы вместо зависимостей
export function fmtCompact(n) {
  if (n == null || Number.isNaN(n)) return '—'
  const abs = Math.abs(n)
  if (abs >= 1e9) return (n / 1e9).toFixed(abs >= 1e10 ? 0 : 1).replace('.', ',') + ' млрд'
  if (abs >= 1e6) return (n / 1e6).toFixed(abs >= 1e7 ? 0 : 1).replace('.', ',') + ' млн'
  if (abs >= 1e3) return (n / 1e3).toFixed(abs >= 1e4 ? 0 : 1).replace('.', ',') + ' тыс'
  return Math.round(n).toLocaleString('ru-RU')
}

export function fmtPercent(x, digits = 0) {
  if (x == null || Number.isNaN(x)) return '—'
  return (x * 100).toFixed(digits).replace('.', ',') + '%'
}

export function niceMax(v) {
  if (v <= 0) return 1
  const mag = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
    if (v <= m * mag) return m * mag
  }
  return 10 * mag
}

export function scaleLinear([d0, d1], [r0, r1]) {
  const k = (r1 - r0) / (d1 - d0 || 1)
  return (v) => r0 + (v - d0) * k
}

export function compactInt(n) {
  return Math.round(n).toLocaleString('ru-RU')
}
