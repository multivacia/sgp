import type pg from 'pg'
import { getOperationalBucketForConveyor, type OperationalBucket } from '../../shared/operationalBucket.js'
import { listConveyorsForDashboard } from './dashboard.repository.js'
import type { ConveyorRowForBucket } from './dashboard.dto.js'
import type { DashboardPeriod } from './dashboard.period.js'
import { buildProgressTree } from '../conveyor-progress/conveyor-progress.service.js'
import {
  listStepHierarchyForConveyors,
  listTimeEntriesForConveyors,
  listPrimaryAssigneesForConveyors,
} from '../conveyor-progress/conveyor-progress.repository.js'

export type DashboardDrillView = 'operational' | 'executive'
export type DashboardOperationalDrillScope = Exclude<OperationalBucket, 'em_execucao'> | 'a_iniciar' | 'em_andamento'
export type DashboardDrillScope = DashboardOperationalDrillScope | 'ativas'

/** Exclusivo do novo Dashboard: separa a produção liberada da produção iniciada.
 * Mantém a precedência de atraso do painel existente, sem dupla contagem. */
export function getDashboardOperationalDrillScope(row: ConveyorRowForBucket, now = new Date()): DashboardOperationalDrillScope {
  const bucket = getOperationalBucketForConveyor(row.operational_status, row.estimated_deadline, now, row.planned_end_date)
  return bucket === 'em_execucao'
    ? (row.operational_status === 'A_INICIAR' ? 'a_iniciar' : 'em_andamento')
    : bucket
}

export function countDashboardOperationalDrillScopes(rows: ConveyorRowForBucket[], now = new Date()): Record<DashboardOperationalDrillScope, number> {
  const counts: Record<DashboardOperationalDrillScope, number> = {
    em_elaboracao: 0, aguardando_planejamento: 0, em_planejamento: 0,
    a_iniciar: 0, em_andamento: 0, em_atraso: 0, finalizadas: 0, canceladas: 0,
  }
  for (const row of rows) counts[getDashboardOperationalDrillScope(row, now)]++
  return counts
}

export async function serviceDashboardOperationalDrillSummary(pool: pg.Pool) {
  const rows = await listConveyorsForDashboard(pool)
  const now = new Date()
  return { counts: countDashboardOperationalDrillScopes(rows, now), generatedAt: now.toISOString() }
}
export const DRILL_PAGE_SIZE = 30

/** Operacional usa a mesma classificação do resumo novo; gerencial mantém as regras existentes. */
export function filterDashboardDrillConveyors(
  rows: ConveyorRowForBucket[], view: DashboardDrillView, scope: DashboardDrillScope,
  completedIds: ReadonlySet<string>, now = new Date(),
): ConveyorRowForBucket[] {
  return rows.filter(row => {
    if (scope === 'ativas') return row.operational_status !== 'FINALIZADA' && row.operational_status !== 'CANCELADA'
    if (view === 'executive' && scope === 'finalizadas') {
      return row.operational_status === 'FINALIZADA' && completedIds.has(row.id)
    }
    if (view === 'operational') return getDashboardOperationalDrillScope(row, now) === scope
    return getOperationalBucketForConveyor(row.operational_status, row.estimated_deadline, now, row.planned_end_date) === scope
  }).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id))
}

export async function serviceDashboardDrillDown(
  pool: pg.Pool, view: DashboardDrillView, scope: DashboardDrillScope,
  period: DashboardPeriod, offset: number,
) {
  const rows = await listConveyorsForDashboard(pool)
  const completedIds = new Set<string>()
  if (view === 'executive' && scope === 'finalizadas') {
    const completed = await pool.query<{ id: string }>(
      `SELECT id::text AS id FROM conveyors
        WHERE deleted_at IS NULL AND operational_status = 'FINALIZADA'
          AND completed_at >= $1::timestamptz AND completed_at < $2::timestamptz`,
      [period.from, period.toExclusive],
    )
    for (const row of completed.rows) completedIds.add(row.id)
  }
  const filtered = filterDashboardDrillConveyors(rows, view, scope, completedIds)
  const page = filtered.slice(offset, offset + DRILL_PAGE_SIZE)
  const ids = page.map(row => row.id)
  if (!ids.length) return { total: filtered.length, offset, items: [] }
  // Uma consulta por conjunto de esteiras, sem N+1. Acumulado idêntico à Evolução.
  const [steps, entries, assignees] = await Promise.all([
    listStepHierarchyForConveyors(pool, ids),
    listTimeEntriesForConveyors(pool, ids, {}),
    listPrimaryAssigneesForConveyors(pool, ids),
  ])
  return { total: filtered.length, offset, items: buildProgressTree(page, steps, entries, assignees) }
}
