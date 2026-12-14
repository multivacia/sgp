import type pg from 'pg'
import { z } from 'zod'
import { resolveActivityPlannedTotalMinutes } from '../../shared/activityOperationalQuantity.js'

export const pendingQuerySchema = z.object({
  os: z.string().trim().max(200).default(''),
  status: z.enum(['PRODUCTION', 'OPEN', 'A_INICIAR', 'EM_ANDAMENTO', 'AGUARDANDO_PLANEJAMENTO', 'EM_PLANEJAMENTO']).default('PRODUCTION'),
  allocation: z.enum(['ALL', 'ASSIGNED', 'UNASSIGNED', 'MULTIPLE']).default('ALL'),
})

export type PendingQuery = z.infer<typeof pendingQuerySchema>
type Assignee = { id: string; name: string }
export type PendingSourceRow = {
  conveyorId: string; osCode: string | null; conveyorName: string; conveyorStatus: string
  activityId: string; taskId: string; task: string; sector: string; activity: string
  activityStatus: string | null; plannedMinutes: number | string | null
  plannedQuantity: number | string | null; realizedMinutes: number | string
  assignees: Assignee[]
}
export type PendingRow = Omit<PendingSourceRow, 'plannedQuantity' | 'plannedMinutes' | 'realizedMinutes'> & {
  plannedMinutes: number; realizedMinutes: number; remainingMinutes: number
  allocation: 'ASSIGNED' | 'UNASSIGNED' | 'MULTIPLE'; collaborator: string; collaboratorKey: string
}
type Totals = { count: number; minutes: number; unassignedMinutes: number }
const empty = (): Totals => ({ count: 0, minutes: 0, unassignedMinutes: 0 })
function add(t: Totals, row: PendingRow) {
  t.count += 1
  t.minutes += row.remainingMinutes
  if (row.allocation !== 'ASSIGNED') t.unassignedMinutes += row.remainingMinutes
}
export function buildPendingReport(source: PendingSourceRow[], query: PendingQuery, collaboratorId?: string) {
  const items: PendingRow[] = []
  for (const row of source) {
    if (['COMPLETED', 'ABORTED'].includes(row.activityStatus ?? '')) continue
    const plannedMinutes = resolveActivityPlannedTotalMinutes(row.plannedMinutes, row.plannedQuantity)
    const realizedMinutes = Math.max(0, Number(row.realizedMinutes) || 0)
    const remainingMinutes = Math.max(0, plannedMinutes - realizedMinutes)
    if (remainingMinutes <= 0) continue
    const assignees = [...new Map(row.assignees.map(a => [a.id, a])).values()]
    if (collaboratorId && !assignees.some(a => a.id === collaboratorId)) continue
    const allocation = assignees.length === 1 ? 'ASSIGNED' : assignees.length === 0 ? 'UNASSIGNED' : 'MULTIPLE'
    if (query.allocation !== 'ALL' && query.allocation !== allocation) continue
    const collaborator = allocation === 'ASSIGNED' ? assignees[0]!.name
      : allocation === 'MULTIPLE' ? 'Múltiplos colaboradores — a distribuir' : 'Sem colaborador definido'
    items.push({ ...row, assignees, plannedMinutes, realizedMinutes, remainingMinutes, allocation, collaborator,
      collaboratorKey: allocation === 'ASSIGNED' ? assignees[0]!.id : allocation })
  }
  const totals = empty()
  const conveyors = new Map<string, Totals & { id: string; os: string; name: string; status: string }>()
  const tasks = new Map<string, Totals & { conveyorId: string; taskId: string; os: string; task: string }>()
  const people = new Map<string, Totals & { key: string; name: string; byOs: Record<string, number> }>()
  for (const row of items) {
    add(totals, row)
    const os = row.osCode || row.conveyorName
    const c = conveyors.get(row.conveyorId) ?? { ...empty(), id: row.conveyorId, os, name: row.conveyorName, status: row.conveyorStatus }
    add(c, row); conveyors.set(c.id, c)
    const taskKey = row.conveyorId + ':' + row.taskId
    const t = tasks.get(taskKey) ?? { ...empty(), conveyorId: row.conveyorId, taskId: row.taskId, os, task: row.task }
    add(t, row); tasks.set(taskKey, t)
    const p = people.get(row.collaboratorKey) ?? { ...empty(), key: row.collaboratorKey, name: row.collaborator, byOs: {} }
    add(p, row); p.byOs[row.conveyorId] = (p.byOs[row.conveyorId] ?? 0) + row.remainingMinutes
    people.set(p.key, p)
  }
  return { generatedAt: new Date().toISOString(), query, totals, items, conveyors: [...conveyors.values()], tasks: [...tasks.values()],
    people: [...people.values()].sort((a, b) => Number(a.key === 'UNASSIGNED' || a.key === 'MULTIPLE') - Number(b.key === 'UNASSIGNED' || b.key === 'MULTIPLE') || a.name.localeCompare(b.name, 'pt-BR')) }
}
export type PendingReport = ReturnType<typeof buildPendingReport>

export async function serviceProductionPending(
  pool: pg.Pool, query: PendingQuery,
  scope?: { conveyorIds: string[]; collaboratorId?: string },
): Promise<PendingReport> {
  if (scope && scope.conveyorIds.length === 0) return buildPendingReport([], query, scope.collaboratorId)
  const production = ['A_INICIAR', 'EM_ANDAMENTO']
  const statuses = query.status === 'PRODUCTION' ? production : query.status === 'OPEN'
    ? [...production, 'AGUARDANDO_PLANEJAMENTO', 'EM_PLANEJAMENTO'] : [query.status]
  const result = await pool.query<PendingSourceRow>(
    `WITH selected_steps AS (
      SELECT cv.id AS conveyor_id, cv.code, cv.name AS conveyor_name, cv.operational_status AS conveyor_status,
             step.id AS step_id, step.name AS activity, step.operational_status AS activity_status,
             step.planned_minutes, step.planned_quantity, opt.id AS task_id, opt.name AS task,
             area.name AS sector, opt.order_index AS task_order, area.order_index AS sector_order, step.order_index AS step_order
      FROM conveyors cv
      JOIN conveyor_nodes step ON step.conveyor_id = cv.id AND step.node_type = 'STEP' AND step.deleted_at IS NULL AND step.is_active = TRUE
      JOIN conveyor_nodes area ON area.id = step.parent_id AND area.node_type = 'AREA' AND area.deleted_at IS NULL AND area.is_active = TRUE
      JOIN conveyor_nodes opt ON opt.id = area.parent_id AND opt.node_type = 'OPTION' AND opt.deleted_at IS NULL AND opt.is_active = TRUE
      WHERE cv.deleted_at IS NULL AND cv.operational_status = ANY($1::text[])
        AND COALESCE(step.operational_status, 'PENDING') NOT IN ('COMPLETED', 'ABORTED')
        AND ($2::text = '' OR strpos(lower(concat_ws(' ', cv.code, cv.name)), lower($2::text)) > 0)
        AND ($3::uuid[] IS NULL OR cv.id = ANY($3::uuid[]))
    ), realized AS (
      SELECT te.conveyor_node_id, SUM(te.minutes) AS minutes
      FROM conveyor_time_entries te JOIN selected_steps s ON s.step_id = te.conveyor_node_id
      WHERE te.deleted_at IS NULL GROUP BY te.conveyor_node_id
    ), assignments AS (
      SELECT cna.conveyor_node_id, jsonb_agg(DISTINCT jsonb_build_object('id', col.id::text, 'name', col.full_name)) AS people
      FROM conveyor_node_assignees cna JOIN selected_steps s ON s.step_id = cna.conveyor_node_id
      JOIN collaborators col ON col.id = cna.collaborator_id AND col.deleted_at IS NULL AND col.is_active = TRUE
      WHERE cna.deleted_at IS NULL AND cna.assignment_type = 'COLLABORATOR' GROUP BY cna.conveyor_node_id
    )
    SELECT s.conveyor_id::text AS "conveyorId", s.code AS "osCode", s.conveyor_name AS "conveyorName", s.conveyor_status AS "conveyorStatus",
      s.step_id::text AS "activityId", s.task_id::text AS "taskId", s.task, s.sector, s.activity, s.activity_status AS "activityStatus",
      s.planned_minutes AS "plannedMinutes", s.planned_quantity AS "plannedQuantity", COALESCE(r.minutes,0)::text AS "realizedMinutes",
      COALESCE(a.people, '[]'::jsonb) AS assignees
    FROM selected_steps s LEFT JOIN realized r ON r.conveyor_node_id = s.step_id
    LEFT JOIN assignments a ON a.conveyor_node_id = s.step_id
    ORDER BY s.code NULLS LAST, s.conveyor_name, s.conveyor_id, s.task_order, s.sector_order, s.step_order, s.step_id`,
    [statuses, query.os, scope?.conveyorIds ?? null],
  )
  return buildPendingReport(result.rows, query, scope?.collaboratorId)
}
