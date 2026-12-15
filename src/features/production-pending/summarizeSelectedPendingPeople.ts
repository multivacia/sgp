import type { PendingReport } from '../../services/production-pending/productionPendingApiService'

/** null representa todos; [] representa nenhum. */
export function summarizeSelectedPendingPeople(people: PendingReport['people'], selected: readonly string[] | null) {
  const ids = new Set(selected ?? [])
  const visible = selected === null ? people : people.filter(p => ids.has(p.key))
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

/** Mantém os grupos de distribuição da consulta e inclui todos os colaboradores ativos, mesmo sem saldo. */
export function includeActivePendingPeople(people: PendingReport['people'], active: PendingReport['activeCollaborators']): PendingReport['people'] {
  const byId = new Map(people.map(p => [p.key, p]))
  for (const p of active) {
    if (!byId.has(p.id)) byId.set(p.id, { key: p.id, name: p.name, count: 0, minutes: 0, unassignedMinutes: 0, byOs: {} })
  }
  const isGroup = (id: string) => id === 'UNASSIGNED' || id === 'MULTIPLE'
  return [...byId.values()].sort((a,b) => Number(isGroup(a.key)) - Number(isGroup(b.key)) || a.name.localeCompare(b.name, 'pt-BR'))
}
