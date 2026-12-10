import { useQuery } from '@tanstack/react-query'
import { keepPreviousData } from '@tanstack/react-query'
import { fetchWorldBank, worldPopulationUrl, countryHistoryUrl, filterAggregates } from '../utils/worldBank.js'

export function usePopulationHistory(cca3) {
  return useQuery({
    queryKey: ['population', 'history', cca3],
    queryFn: async () => {
      const { rows } = await fetchWorldBank(countryHistoryUrl(cca3))
      const sorted = [...rows].sort((a, b) => Number(a.date) - Number(b.date))
      const years = sorted.map((r) => Number(r.date))
      const values = []
      let last = null
      for (const r of sorted) {
        if (r.value != null) last = r.value
        values.push(last)
      }
      return { years, values }
    },
    staleTime: 7 * 24 * 60 * 60 * 1000,
    gcTime: 30 * 24 * 60 * 60 * 1000,
    retry: 3,
    enabled: !!cca3,
  })
}

export function useWorldPopulation(year, cca3Set) {
  return useQuery({
    queryKey: ['population', 'world', year],
    queryFn: async () => {
      const { rows } = await fetchWorldBank(worldPopulationUrl(year))
      const filtered = cca3Set ? filterAggregates(rows, cca3Set) : rows
      const map = new Map()
      for (const r of filtered) {
        if (r.value != null) map.set(r.countryiso3code, r.value)
      }
      return map
    },
    staleTime: 7 * 24 * 60 * 60 * 1000,
    gcTime: 30 * 24 * 60 * 60 * 1000,
    placeholderData: keepPreviousData,
    enabled: !!year,
  })
}