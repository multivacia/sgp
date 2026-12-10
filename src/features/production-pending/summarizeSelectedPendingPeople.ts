import type { PendingReport } from '../../services/production-pending/productionPendingApiService'

/** Seleção vazia representa todos, inclusive os grupos de carga a distribuir. */
export function summarizeSelectedPendingPeople(people: PendingReport['people'], selected: readonly string[]) {
  const ids = new Set(selected)
  const visible = ids.size === 0 ? people : people.filter(p => ids.has(p.key))
  const totals = { count: 0, minutes: 0, byOs: {} as Record<string, number> }
  for (const p of visible) {
    totals.count += p.count
    totals.minutes += p.minutes
    for (const [os, minutes] of Object.entries(p.byOs)) {
      totals.byOs[os] = (totals.byOs[os] ?? 0) + minutes
    }
  }
  return { people: visible, ...totals }
}
