import type pg from 'pg'
import { z } from 'zod'
import { isValidDateOnly } from '../../shared/operationalWorkDate.js'
import { CONVEYOR_OPERATIONAL_STATUSES } from '../conveyors/conveyorOperationalStatus.js'
import { pendingQuerySchema, serviceProductionPending } from '../production-pending/production-pending.service.js'
import { conveyorProgressQuerySchema } from './conveyor-progress.schemas.js'
import { listConveyorsForProgress } from './conveyor-progress.repository.js'
import { serviceConveyorProgress } from './conveyor-progress.service.js'

const civilDate = z.string().refine(isValidDateOnly, 'Informe uma data válida.').optional()
const PRODUCTION = ['A_INICIAR', 'EM_ANDAMENTO'] as const
const OPEN = [...PRODUCTION, 'AGUARDANDO_PLANEJAMENTO', 'EM_PLANEJAMENTO'] as const
export const productionOverviewQuerySchema = conveyorProgressQuerySchema.extend({
  operationalStatus: z.enum([...CONVEYOR_OPERATIONAL_STATUSES, 'PRODUCTION', 'OPEN'] as const).optional(),
  plannedStartFrom: civilDate,
  plannedEndTo: civilDate,
  allocation: pendingQuerySchema.shape.allocation,
}).superRefine((q, ctx) => {
  if (q.plannedStartFrom && q.plannedEndTo && q.plannedStartFrom > q.plannedEndTo)
    ctx.addIssue({ code: 'custom', path: ['plannedEndTo'], message: 'A data inicial prevista não pode ser posterior à final.' })
  if (q.timeEntryFrom && q.timeEntryTo && Date.parse(q.timeEntryFrom) > Date.parse(q.timeEntryTo))
    ctx.addIssue({ code: 'custom', path: ['timeEntryTo'], message: 'A data inicial dos apontamentos não pode ser posterior à final.' })
})
export type ProductionOverviewQuery = z.infer<typeof productionOverviewQuerySchema>

export function overviewScopeFilters(q: ProductionOverviewQuery) {
  const operationalStatuses = q.operationalStatus === 'PRODUCTION' ? PRODUCTION
    : q.operationalStatus === 'OPEN' ? OPEN
    : q.operationalStatus ? [q.operationalStatus] : undefined
  return { search: q.search, plannedStartFrom: q.plannedStartFrom, plannedEndTo: q.plannedEndTo, operationalStatuses }
}

export async function serviceProductionOverview(pool: pg.Pool, q: ProductionOverviewQuery) {
  const generatedAt = new Date().toISOString()
  const scope = await listConveyorsForProgress(pool, overviewScopeFilters(q))
  // O período dos apontamentos afeta somente a evolução; o colaborador filtra autor na evolução e alocação nas pendências.
  // A consulta de pendências usa os mesmos IDs de OS, mas todas as horas acumuladas.
  const [progress, pending, active] = await Promise.all([
    serviceConveyorProgress(pool, {
      timeEntryFrom: q.timeEntryFrom, timeEntryTo: q.timeEntryTo,
      collaboratorId: q.collaboratorId, onlyExceeded: q.onlyExceeded,
    }, scope),
    serviceProductionPending(pool, { os: '', status: 'OPEN', allocation: q.allocation },
      { conveyorIds: scope.map(c => c.id), collaboratorId: q.collaboratorId }),
    pool.query<{ id: string; name: string }>(
      'SELECT id::text AS id, full_name AS name FROM collaborators WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY full_name',
    ),
  ])
  return { generatedAt, progress, pending: { ...pending, generatedAt, activeCollaborators: active.rows } }
}
