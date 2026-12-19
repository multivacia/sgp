import type pg from 'pg'

/** Cabeçalho da esteira exibido no Kiosk 2.0 (sem cliente e sem placa). */
export type KioskV2ConveyorHeaderRow = {
  id: string
  code: string | null
  name: string
  vehicle: string | null
  operational_status: string
  /** Fim previsto (YYYY-MM-DD) extraído do prazo (migration 0055), ou null. */
  planned_end_date: string | null
}

/** Nó ativo da estrutura da esteira (OPTION → AREA → STEP). */
export type KioskV2StructureNodeRow = {
  id: string
  parent_id: string | null
  node_type: 'OPTION' | 'AREA' | 'STEP'
  name: string
  order_index: number
  planned_minutes: number | null
  operational_status: string | null
}

export async function findKioskV2ConveyorHeader(
  pool: pg.Pool,
  conveyorId: string,
): Promise<KioskV2ConveyorHeaderRow | null> {
  const r = await pool.query<KioskV2ConveyorHeaderRow>(
    `
    SELECT cv.id::text AS id,
           cv.code,
           cv.name,
           cv.vehicle,
           cv.operational_status::text AS operational_status,
           cv.planned_end_date::text AS planned_end_date
    FROM conveyors cv
    WHERE cv.id = $1::uuid
      AND cv.deleted_at IS NULL
    `,
    [conveyorId],
  )
  return r.rows[0] ?? null
}

/** Estrutura ativa da esteira, já ordenada por nível e `order_index`. */
export async function listKioskV2ConveyorStructure(
  pool: pg.Pool,
  conveyorId: string,
): Promise<KioskV2StructureNodeRow[]> {
  const r = await pool.query<KioskV2StructureNodeRow>(
    `
    SELECT n.id::text AS id,
           n.parent_id::text AS parent_id,
           n.node_type::text AS node_type,
           n.name,
           COALESCE(n.order_index, 0)::int AS order_index,
           n.planned_minutes::int AS planned_minutes,
           n.operational_status::text AS operational_status
    FROM conveyor_nodes n
    WHERE n.conveyor_id = $1::uuid
      AND n.deleted_at IS NULL
      AND n.is_active = TRUE
      AND n.node_type IN ('OPTION', 'AREA', 'STEP')
    ORDER BY n.order_index, n.id
    `,
    [conveyorId],
  )
  return r.rows
}

/** Último apontamento do colaborador por esteira, em ISO 8601 (ordenação da tela de carros). */
export async function findLastTimeEntryAtByConveyorForCollaborator(
  pool: pg.Pool,
  collaboratorId: string,
  conveyorIds: string[],
): Promise<Map<string, string>> {
  if (conveyorIds.length === 0) return new Map()
  const r = await pool.query<{ conveyor_id: string; last_entry_at: Date | string }>(
    `
    SELECT cte.conveyor_id::text AS conveyor_id,
           MAX(cte.entry_at) AS last_entry_at
    FROM conveyor_time_entries cte
    WHERE cte.collaborator_id = $1::uuid
      AND cte.conveyor_id = ANY($2::uuid[])
      AND cte.deleted_at IS NULL
    GROUP BY cte.conveyor_id
    `,
    [collaboratorId, conveyorIds],
  )
  const m = new Map<string, string>()
  for (const row of r.rows) {
    const d = row.last_entry_at instanceof Date ? row.last_entry_at : new Date(row.last_entry_at)
    if (!Number.isNaN(d.getTime())) m.set(row.conveyor_id, d.toISOString())
  }
  return m
}

/**
 * Minutos previstos do plano semanal publicado vigente para o colaborador, por STEP.
 * Mesma fonte usada pelo backend na regra de excesso de tempo do Modo Produção.
 */
export async function listPublishedPlanMinutesByStepForCollaborator(
  pool: pg.Pool,
  input: { collaboratorId: string; conveyorId: string },
): Promise<Map<string, number>> {
  const r = await pool.query<{ step_id: string; planned_minutes: number | null }>(
    `
    SELECT DISTINCT ON (i.activity_node_id)
           i.activity_node_id::text AS step_id,
           i.planned_minutes
    FROM operational_work_plan_items i
    INNER JOIN operational_work_plans p
      ON p.id = i.work_plan_id
      AND p.deleted_at IS NULL
      AND p.status = 'PUBLISHED'
    WHERE i.deleted_at IS NULL
      AND i.status = 'PLANNED'
      AND i.conveyor_id = $1::uuid
      AND i.assigned_collaborator_id = $2::uuid
    ORDER BY i.activity_node_id, i.planned_date DESC, i.planned_order ASC
    `,
    [input.conveyorId, input.collaboratorId],
  )
  const m = new Map<string, number>()
  for (const row of r.rows) {
    const v = row.planned_minutes
    if (v != null && Number.isFinite(v) && v > 0) m.set(row.step_id, Math.floor(v))
  }
  return m
}

/** Fim previsto (YYYY-MM-DD) por esteira — base do selo de atraso (regra do Painel Operacional). */
export async function findPlannedEndDateByConveyor(
  pool: pg.Pool,
  conveyorIds: string[],
): Promise<Map<string, { operationalStatus: string; plannedEndDate: string | null }>> {
  if (conveyorIds.length === 0) return new Map()
  const r = await pool.query<{ id: string; operational_status: string; planned_end_date: string | null }>(
    `
    SELECT cv.id::text AS id,
           cv.operational_status::text AS operational_status,
           cv.planned_end_date::text AS planned_end_date
    FROM conveyors cv
    WHERE cv.id = ANY($1::uuid[])
      AND cv.deleted_at IS NULL
    `,
    [conveyorIds],
  )
  const m = new Map<string, { operationalStatus: string; plannedEndDate: string | null }>()
  for (const row of r.rows) {
    m.set(row.id, { operationalStatus: row.operational_status, plannedEndDate: row.planned_end_date })
  }
  return m
}

/**
 * Responsáveis por STEP da esteira, para o colaborador ver quem faz cada atividade
 * (há dependência entre atividades). Colaboradores (principal primeiro) e times.
 */
export async function listStepResponsibleNames(
  pool: pg.Pool,
  conveyorId: string,
): Promise<Map<string, { collaborators: string[]; teams: string[] }>> {
  const r = await pool.query<{
    step_id: string
    assignment_type: string
    is_primary: boolean
    collaborator_name: string | null
    team_name: string | null
  }>(
    `
    SELECT a.conveyor_node_id::text AS step_id,
           a.assignment_type::text AS assignment_type,
           COALESCE(a.is_primary, FALSE) AS is_primary,
           COALESCE(NULLIF(TRIM(c.nickname), ''), c.full_name) AS collaborator_name,
           t.name AS team_name
    FROM conveyor_node_assignees a
    LEFT JOIN collaborators c ON c.id = a.collaborator_id
    LEFT JOIN teams t ON t.id = a.team_id AND t.deleted_at IS NULL
    WHERE a.conveyor_id = $1::uuid
      AND a.deleted_at IS NULL
    ORDER BY a.conveyor_node_id, a.is_primary DESC, a.order_index NULLS LAST, a.created_at
    `,
    [conveyorId],
  )
  const m = new Map<string, { collaborators: string[]; teams: string[] }>()
  for (const row of r.rows) {
    const cur = m.get(row.step_id) ?? { collaborators: [], teams: [] }
    if (row.assignment_type === 'TEAM') {
      const name = row.team_name?.trim()
      if (name && !cur.teams.includes(name)) cur.teams.push(name)
    } else {
      const name = row.collaborator_name?.trim()
      if (name && !cur.collaborators.includes(name)) cur.collaborators.push(name)
    }
    m.set(row.step_id, cur)
  }
  return m
}
