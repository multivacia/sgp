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
export type DashboardDrillScope = OperationalBucket | 'ativas'
export const DRILL_PAGE_SIZE = 30

/** Mesma classificação do Dashboard; gerencial restringe apenas as concluídas ao período. */
export function filterDashboardDrillConveyors(
  rows: ConveyorRowForBucket[], view: DashboardDrillView, scope: DashboardDrillScope,
  completedIds: ReadonlySet<string>, now = new Date(),
): ConveyorRowForBucket[] {
  return rows.filter(row => {
    if (scope === 'ativas') return row.operational_status !== 'FINALIZADA' && row.operational_status !== 'CANCELADA'
    if (view === 'executive' && scope === 'finalizadas') {
      return row.operational_status === 'FINALIZADA' && completedIds.has(row.id)
    }
    return getOperationalBucketForConveyor(row.operational_status, row.estimated_deadline, now) === scope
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
