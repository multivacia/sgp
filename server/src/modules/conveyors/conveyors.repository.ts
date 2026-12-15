import type pg from 'pg'
import { randomUUID } from 'node:crypto'
import type { ConveyorNodeStepOperationalStatusDb } from './stepOperationalStatus.js'
import type { ConveyorOperationalStatusDb } from './conveyorOperationalStatus.js'

export type { ConveyorOperationalStatusDb } from './conveyorOperationalStatus.js'

export type InsertConveyorRow = {
  id: string
  code: string | null
  name: string
  client_name: string | null
  vehicle: string | null
  model_version: string | null
  plate: string | null
  initial_notes: string | null
  responsible: string | null
  estimated_deadline: string | null
  priority: 'alta' | 'media' | 'baixa'
  origin_register: 'MANUAL' | 'BASE' | 'HYBRID'
  base_ref_snapshot: string | null
  base_code_snapshot: string | null
  base_name_snapshot: string | null
  base_version_snapshot: number | null
  total_options: number
  total_areas: number
  total_steps: number
  total_planned_minutes: number
  metadata_json: unknown | null
  operational_status: ConveyorOperationalStatusDb
  completed_at: string | null
}

export type ConveyorListRow = {
  id: string
  code: string | null
  name: string
  client_name: string | null
  responsible: string | null
  priority: 'alta' | 'media' | 'baixa'
  origin_register: 'MANUAL' | 'BASE' | 'HYBRID'
  created_at: string
  operational_status: ConveyorOperationalStatusDb
  completed_at: string | null
  estimated_deadline: string | null
  planned_start_date?: string | null
  planned_end_date?: string | null
  total_steps: number
  panel_section: ConveyorPanelSection
  panel_section_manual: boolean
}

/** Seção efetiva da esteira no Painel operacional. */
export type ConveyorPanelSection = 'OPERACIONAL' | 'HISTORICO'

/** Visão da listagem do Painel operacional (`GET /conveyors?view=`). */
export type ConveyorPanelView = 'operacional' | 'historico' | 'todas'

/**
 * Joins que calculam a seção efetiva (`ps.panel_section`) e se ela vem de
 * arquivamento manual (`ps.panel_section_manual`), sem duplicar linhas de `conveyors`.
 *
 * Regra (avaliada nesta ordem, só para FINALIZADA/CANCELADA; abertas são sempre OPERACIONAL):
 * 1. último evento de arquivamento = CONVEYOR_ARCHIVED → HISTORICO;
 * 2. último evento = CONVEYOR_UNARCHIVED no mês corrente (São Paulo) → OPERACIONAL;
 * 3. regra automática: data de encerramento (`completed_at` / `canceled_at`) anterior ao
 *    1º dia do mês corrente em America/Sao_Paulo, ou nula (legado) → HISTORICO; senão OPERACIONAL.
 *
 * `refParam` = placeholder de um `timestamptz` opcional (NULL → `now()`); permite testar a
 * virada de mês sem depender do relógio. Não é exposto na API.
 */
function conveyorPanelSectionJoinsSql(refParam: string): string {
  return `
    CROSS JOIN (
      SELECT
        date_trunc('month', COALESCE(${refParam}::timestamptz, now()) AT TIME ZONE 'America/Sao_Paulo')
          AT TIME ZONE 'America/Sao_Paulo' AS month_start
    ) psm
    LEFT JOIN LATERAL (
      SELECT
        e.event_type AS archive_event_type,
        e.occurred_at AS archive_event_at
      FROM conveyor_operational_events e
      WHERE e.conveyor_id = conveyors.id
        AND e.event_type IN ('CONVEYOR_ARCHIVED', 'CONVEYOR_UNARCHIVED')
      ORDER BY e.occurred_at DESC, e.created_at DESC
      LIMIT 1
    ) pse ON TRUE
    CROSS JOIN LATERAL (
      SELECT
        CASE
          WHEN conveyors.operational_status NOT IN ('FINALIZADA', 'CANCELADA') THEN 'OPERACIONAL'
          WHEN pse.archive_event_type = 'CONVEYOR_ARCHIVED' THEN 'HISTORICO'
          WHEN pse.archive_event_type = 'CONVEYOR_UNARCHIVED'
            AND pse.archive_event_at >= psm.month_start THEN 'OPERACIONAL'
          WHEN conveyors.operational_status = 'FINALIZADA' THEN
            CASE
              WHEN conveyors.completed_at IS NULL OR conveyors.completed_at < psm.month_start
                THEN 'HISTORICO'
              ELSE 'OPERACIONAL'
            END
          ELSE
            CASE
              WHEN conveyors.canceled_at IS NULL OR conveyors.canceled_at < psm.month_start
                THEN 'HISTORICO'
              ELSE 'OPERACIONAL'
            END
        END AS panel_section,
        COALESCE(
          conveyors.operational_status IN ('FINALIZADA', 'CANCELADA')
          AND (
            pse.archive_event_type = 'CONVEYOR_ARCHIVED'
            OR (
              pse.archive_event_type = 'CONVEYOR_UNARCHIVED'
              AND pse.archive_event_at >= psm.month_start
            )
          ),
          FALSE
        ) AS panel_section_manual
    ) ps
  `
}

export type ConveyorPanelSectionLockedRow = {
  id: string
  operational_status: ConveyorOperationalStatusDb
  panel_section: ConveyorPanelSection
  panel_section_manual: boolean
}

/**
 * Seção efetiva de uma esteira, com lock da linha (`FOR UPDATE OF conveyors`).
 * Usar dentro de transação (arquivar/desarquivar).
 */
export async function lockConveyorPanelSection(
  client: pg.PoolClient,
  conveyorId: string,
): Promise<ConveyorPanelSectionLockedRow | null> {
  const r = await client.query<ConveyorPanelSectionLockedRow>(
    `
    SELECT
      conveyors.id::text AS id,
      conveyors.operational_status,
      ps.panel_section,
      ps.panel_section_manual
    FROM conveyors
    ${conveyorPanelSectionJoinsSql('$2')}
    WHERE conveyors.id = $1::uuid AND conveyors.deleted_at IS NULL
    FOR UPDATE OF conveyors
    `,
    [conveyorId, null],
  )
  return r.rows[0] ?? null
}

export type ConveyorDetailRow = {
  id: string
  code: string | null
  name: string
  client_name: string | null
  vehicle: string | null
  model_version: string | null
  plate: string | null
  initial_notes: string | null
  responsible: string | null
  priority: 'alta' | 'media' | 'baixa'
  origin_register: 'MANUAL' | 'BASE' | 'HYBRID'
  base_ref_snapshot: string | null
  base_code_snapshot: string | null
  base_name_snapshot: string | null
  base_version_snapshot: number | null
  metadata_json: unknown | null
  operational_status: ConveyorOperationalStatusDb
  created_at: string
  completed_at: string | null
  estimated_deadline: string | null
  planned_start_date?: string | null
  planned_end_date?: string | null
  total_options: number
  total_areas: number
  total_steps: number
  total_planned_minutes: number
}

export type ConveyorNodeFlatRow = {
  id: string
  parent_id: string | null
  node_type: 'OPTION' | 'AREA' | 'STEP'
  order_index: number
  name: string
  planned_minutes: number | null
  planned_quantity: number
  source_origin: 'manual' | 'reaproveitada' | 'base'
  is_active: boolean
  /** Apenas STEPs; OPTION/AREA = null. */
  operational_status: ConveyorNodeStepOperationalStatusDb | null
  operational_completed_at: string | null
  operational_completed_by: string | null
  operational_completed_by_email: string | null
  aborted_at: string | null
  aborted_by: string | null
  aborted_by_email: string | null
  abort_reason_code: string | null
  abort_reason_text: string | null
  abort_reason_label_snapshot: string | null
}

/** Atualização atómica de status + completed_at (modo calculado no serviço). */
export type CompletedAtUpdateMode = 'now' | 'clear' | 'keep'

export async function findConveyorById(
  pool: pg.Pool,
  id: string,
): Promise<ConveyorDetailRow | null> {
  const r = await pool.query<{
    id: string
    code: string | null
    name: string
    client_name: string | null
    vehicle: string | null
    model_version: string | null
    plate: string | null
    initial_notes: string | null
    responsible: string | null
    priority: 'alta' | 'media' | 'baixa'
    origin_register: 'MANUAL' | 'BASE' | 'HYBRID'
    base_ref_snapshot: string | null
    base_code_snapshot: string | null
    base_name_snapshot: string | null
    base_version_snapshot: number | null
    metadata_json: unknown | null
    operational_status: ConveyorOperationalStatusDb
    created_at: Date
    completed_at: Date | null
    estimated_deadline: string | null
    planned_start_date: string | null
    planned_end_date: string | null
    total_options: number
    total_areas: number
    total_steps: number
    total_planned_minutes: number
  }>(
    `
    SELECT
      id::text,
      code,
      name,
      client_name,
      vehicle,
      model_version,
      plate,
      initial_notes,
      responsible,
      priority,
      origin_register,
      base_ref_snapshot,
      base_code_snapshot,
      base_name_snapshot,
      base_version_snapshot,
      metadata_json,
      operational_status,
      created_at,
      completed_at,
      estimated_deadline,
      to_char(planned_start_date, 'YYYY-MM-DD') AS planned_start_date,
      to_char(planned_end_date, 'YYYY-MM-DD') AS planned_end_date,
      total_options,
      total_areas,
      total_steps,
      total_planned_minutes
    FROM conveyors
    WHERE id = $1::uuid AND deleted_at IS NULL
    `,
    [id],
  )
  const row = r.rows[0]
  if (!row) return null
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    client_name: row.client_name,
    vehicle: row.vehicle,
    model_version: row.model_version,
    plate: row.plate,
    initial_notes: row.initial_notes,
    responsible: row.responsible,
    priority: row.priority,
    origin_register: row.origin_register,
    base_ref_snapshot: row.base_ref_snapshot,
    base_code_snapshot: row.base_code_snapshot,
    base_name_snapshot: row.base_name_snapshot,
    base_version_snapshot: row.base_version_snapshot,
    metadata_json: row.metadata_json,
    operational_status: row.operational_status,
    created_at: row.created_at.toISOString(),
    completed_at: row.completed_at ? row.completed_at.toISOString() : null,
    estimated_deadline: row.estimated_deadline,
    planned_start_date: row.planned_start_date,
    planned_end_date: row.planned_end_date,
    total_options: row.total_options,
    total_areas: row.total_areas,
    total_steps: row.total_steps,
    total_planned_minutes: row.total_planned_minutes,
  }
}

export async function listConveyorNodesByConveyorId(
  pool: pg.Pool | pg.PoolClient,
  conveyorId: string,
): Promise<ConveyorNodeFlatRow[]> {
  const r = await pool.query<{
    id: string
    parent_id: string | null
    node_type: 'OPTION' | 'AREA' | 'STEP'
    order_index: number
    name: string
    planned_minutes: number | null
    planned_quantity: number
    source_origin: 'manual' | 'reaproveitada' | 'base'
    is_active: boolean
    operational_status: ConveyorNodeStepOperationalStatusDb | null
    operational_completed_at: Date | null
    operational_completed_by: string | null
    operational_completed_by_email: string | null
    aborted_at: Date | null
    aborted_by: string | null
    aborted_by_email: string | null
    abort_reason_code: string | null
    abort_reason_text: string | null
    abort_reason_label_snapshot: string | null
  }>(
    `
    SELECT
      cn.id::text,
      cn.parent_id::text,
      cn.node_type,
      cn.order_index,
      cn.name,
      cn.planned_minutes,
      cn.planned_quantity,
      cn.source_origin,
      cn.is_active,
      cn.operational_status,
      cn.operational_completed_at,
      cn.operational_completed_by::text,
      au.email AS operational_completed_by_email,
      cn.aborted_at,
      cn.aborted_by::text,
      au_abort.email AS aborted_by_email,
      cn.abort_reason_code,
      cn.abort_reason_text,
      cn.abort_reason_label_snapshot
    FROM conveyor_nodes cn
    LEFT JOIN app_users au ON au.id = cn.operational_completed_by
    LEFT JOIN app_users au_abort ON au_abort.id = cn.aborted_by
    WHERE cn.conveyor_id = $1::uuid AND cn.deleted_at IS NULL
    `,
    [conveyorId],
  )
  return r.rows.map((row) => ({
    id: row.id,
    parent_id: row.parent_id,
    node_type: row.node_type,
    order_index: row.order_index,
    name: row.name,
    planned_minutes: row.planned_minutes,
    planned_quantity: row.planned_quantity,
    source_origin: row.source_origin,
    is_active: row.is_active,
    operational_status: row.operational_status,
    operational_completed_at: row.operational_completed_at
      ? row.operational_completed_at.toISOString()
      : null,
    operational_completed_by: row.operational_completed_by,
    operational_completed_by_email: row.operational_completed_by_email,
    aborted_at: row.aborted_at ? row.aborted_at.toISOString() : null,
    aborted_by: row.aborted_by,
    aborted_by_email: row.aborted_by_email,
    abort_reason_code: row.abort_reason_code,
    abort_reason_text: row.abort_reason_text,
    abort_reason_label_snapshot: row.abort_reason_label_snapshot,
  }))
}

/** Nós ativos (is_active) da esteira — edição incremental / detalhe. */
export async function listActiveConveyorNodesByConveyorId(
  pool: pg.Pool | pg.PoolClient,
  conveyorId: string,
): Promise<ConveyorNodeFlatRow[]> {
  const all = await listConveyorNodesByConveyorId(pool, conveyorId)
  return all.filter((n) => n.is_active)
}

/** Campos mínimos para linearização OPTION → AREA → STEP (sequência recomendada). */
export async function listConveyorNodesForSequenceAnalysis(
  pool: pg.Pool | pg.PoolClient,
  conveyorId: string,
): Promise<
  Array<{
    id: string
    parent_id: string | null
    node_type: 'OPTION' | 'AREA' | 'STEP'
    order_index: number
    name: string
    operational_status: ConveyorNodeStepOperationalStatusDb | null
    is_active: boolean
  }>
> {
  const r = await pool.query<{
    id: string
    parent_id: string | null
    node_type: 'OPTION' | 'AREA' | 'STEP'
    order_index: number
    name: string
    operational_status: ConveyorNodeStepOperationalStatusDb | null
    is_active: boolean
  }>(
    `
    SELECT
      cn.id::text,
      cn.parent_id::text,
      cn.node_type,
      cn.order_index,
      cn.name,
      cn.operational_status,
      cn.is_active
    FROM conveyor_nodes cn
    WHERE cn.conveyor_id = $1::uuid AND cn.deleted_at IS NULL
    `,
    [conveyorId],
  )
  return r.rows
}

// TODO(definitivo): considerar assigned_team_id + team_members
export async function listPlannedCollaboratorsByActivityNode(
  pool: pg.Pool | pg.PoolClient,
  conveyorId: string,
): Promise<Map<string, Set<string>>> {
  const r = await pool.query<{ activity_node_id: string; assigned_collaborator_id: string }>(
    `SELECT activity_node_id::text, assigned_collaborator_id::text
       FROM operational_work_plan_items
      WHERE conveyor_id = $1::uuid
        AND deleted_at IS NULL
        AND status <> 'CANCELLED'
        AND assigned_collaborator_id IS NOT NULL`,
    [conveyorId],
  )
  const map = new Map<string, Set<string>>()
  for (const row of r.rows) {
    const set = map.get(row.activity_node_id) ?? new Set<string>()
    set.add(row.assigned_collaborator_id)
    map.set(row.activity_node_id, set)
  }
  return map
}

export async function updateConveyorNodeStepOperationalFields(
  pool: pg.Pool | pg.PoolClient,
  conveyorId: string,
  nodeId: string,
  fields: {
    operational_status: ConveyorNodeStepOperationalStatusDb
    operational_completed_at: string | null
    operational_completed_by: string | null
  },
): Promise<boolean> {
  const r = await pool.query<{ id: string }>(
    `UPDATE conveyor_nodes SET
       operational_status = $3::varchar,
       operational_completed_at = $4::timestamptz,
       operational_completed_by = $5::uuid,
       updated_at = now()
     WHERE id = $2::uuid
       AND conveyor_id = $1::uuid
       AND deleted_at IS NULL
       AND node_type = 'STEP'
     RETURNING id::text`,
    [
      conveyorId,
      nodeId,
      fields.operational_status,
      fields.operational_completed_at,
      fields.operational_completed_by,
    ],
  )
  return Boolean(r.rows[0])
}

/** Dispensa: ABORTED + auditoria própria (não toca operational_completed_*). */
export async function updateConveyorNodeStepAborted(
  pool: pg.Pool | pg.PoolClient,
  conveyorId: string,
  nodeId: string,
  fields: {
    aborted_at: string
    aborted_by: string
    abort_reason_code: string
    abort_reason_text: string | null
    abort_reason_label_snapshot: string
    /** Origens permitidas — update condicional sob lock. */
    expectedStatuses: readonly ConveyorNodeStepOperationalStatusDb[]
  },
): Promise<boolean> {
  const r = await pool.query<{ id: string }>(
    `UPDATE conveyor_nodes SET
       operational_status = 'ABORTED',
       aborted_at = $3::timestamptz,
       aborted_by = $4::uuid,
       abort_reason_code = $5::varchar,
       abort_reason_text = $6::text,
       abort_reason_label_snapshot = $7::text,
       updated_at = now()
     WHERE id = $2::uuid
       AND conveyor_id = $1::uuid
       AND deleted_at IS NULL
       AND node_type = 'STEP'
       AND operational_status = ANY($8::varchar[])
     RETURNING id::text`,
    [
      conveyorId,
      nodeId,
      fields.aborted_at,
      fields.aborted_by,
      fields.abort_reason_code,
      fields.abort_reason_text,
      fields.abort_reason_label_snapshot,
      [...fields.expectedStatuses],
    ],
  )
  return Boolean(r.rows[0])
}

/** Restaura dispensa: ABORTED → REOPENED e limpa auditoria de aborto. */
export async function updateConveyorNodeStepRestoreAborted(
  pool: pg.Pool | pg.PoolClient,
  conveyorId: string,
  nodeId: string,
): Promise<boolean> {
  const r = await pool.query<{ id: string }>(
    `UPDATE conveyor_nodes SET
       operational_status = 'REOPENED',
       aborted_at = NULL,
       aborted_by = NULL,
       abort_reason_code = NULL,
       abort_reason_text = NULL,
       abort_reason_label_snapshot = NULL,
       updated_at = now()
     WHERE id = $2::uuid
       AND conveyor_id = $1::uuid
       AND deleted_at IS NULL
       AND node_type = 'STEP'
       AND operational_status = 'ABORTED'
     RETURNING id::text`,
    [conveyorId, nodeId],
  )
  return Boolean(r.rows[0])
}

export async function updateConveyorOperationalStatus(
  pool: pg.Pool | pg.PoolClient,
  conveyorId: string,
  nextStatus: ConveyorOperationalStatusDb,
  completedAtMode: CompletedAtUpdateMode,
): Promise<ConveyorDetailRow | null> {
  const r = await pool.query<{
    id: string
    code: string | null
    name: string
    client_name: string | null
    vehicle: string | null
    model_version: string | null
    plate: string | null
    initial_notes: string | null
    responsible: string | null
    priority: 'alta' | 'media' | 'baixa'
    origin_register: 'MANUAL' | 'BASE' | 'HYBRID'
    base_ref_snapshot: string | null
    base_code_snapshot: string | null
    base_name_snapshot: string | null
    base_version_snapshot: number | null
    metadata_json: unknown | null
    operational_status: ConveyorOperationalStatusDb
    created_at: Date
    completed_at: Date | null
    estimated_deadline: string | null
    planned_start_date: string | null
    planned_end_date: string | null
    total_options: number
    total_areas: number
    total_steps: number
    total_planned_minutes: number
  }>(
    `
    UPDATE conveyors SET
      operational_status = $2::varchar,
      completed_at = CASE
        WHEN $3::text = 'now' THEN now()
        WHEN $3::text = 'clear' THEN NULL
        ELSE completed_at
      END,
      -- Data de encerramento por cancelamento (aba Histórico do Painel operacional).
      canceled_at = CASE
        WHEN $2::varchar = 'CANCELADA' AND operational_status <> 'CANCELADA' THEN now()
        ELSE canceled_at
      END,
      updated_at = now()
    WHERE id = $1::uuid AND deleted_at IS NULL
    RETURNING
      id::text,
      code,
      name,
      client_name,
      vehicle,
      model_version,
      plate,
      initial_notes,
      responsible,
      priority,
      origin_register,
      base_ref_snapshot,
      base_code_snapshot,
      base_name_snapshot,
      base_version_snapshot,
      metadata_json,
      operational_status,
      created_at,
      completed_at,
      estimated_deadline,
      to_char(planned_start_date, 'YYYY-MM-DD') AS planned_start_date,
      to_char(planned_end_date, 'YYYY-MM-DD') AS planned_end_date,
      total_options,
      total_areas,
      total_steps,
      total_planned_minutes
    `,
    [conveyorId, nextStatus, completedAtMode],
  )
  const row = r.rows[0]
  if (!row) return null
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    client_name: row.client_name,
    vehicle: row.vehicle,
    model_version: row.model_version,
    plate: row.plate,
    initial_notes: row.initial_notes,
    responsible: row.responsible,
    priority: row.priority,
    origin_register: row.origin_register,
    base_ref_snapshot: row.base_ref_snapshot,
    base_code_snapshot: row.base_code_snapshot,
    base_name_snapshot: row.base_name_snapshot,
    base_version_snapshot: row.base_version_snapshot,
    metadata_json: row.metadata_json,
    operational_status: row.operational_status,
    created_at: row.created_at.toISOString(),
    completed_at: row.completed_at ? row.completed_at.toISOString() : null,
    estimated_deadline: row.estimated_deadline,
    planned_start_date: row.planned_start_date,
    planned_end_date: row.planned_end_date,
    total_options: row.total_options,
    total_areas: row.total_areas,
    total_steps: row.total_steps,
    total_planned_minutes: row.total_planned_minutes,
  }
}

export type InsertConveyorNodeRow = {
  id: string
  conveyor_id: string
  parent_id: string | null
  root_id: string
  node_type: 'OPTION' | 'AREA' | 'STEP'
  source_origin: 'manual' | 'reaproveitada' | 'base'
  code: string | null
  name: string
  description: string | null
  order_index: number
  level_depth: number
  is_active: boolean
  planned_minutes: number | null
  planned_quantity: number
  default_responsible_id: string | null
  required: boolean
  source_key: string | null
  metadata_json: unknown | null
  operational_status: ConveyorNodeStepOperationalStatusDb | null
  operational_completed_at: string | null
  operational_completed_by: string | null
}

export async function insertConveyor(
  client: pg.PoolClient,
  row: InsertConveyorRow,
): Promise<{ id: string; created_at: string }> {
  const r = await client.query<{ id: string; created_at: Date }>(
    `INSERT INTO conveyors (
      id, code, name, client_name, vehicle, model_version, plate,
      initial_notes, responsible, estimated_deadline, priority,
      origin_register, base_ref_snapshot, base_code_snapshot, base_name_snapshot, base_version_snapshot,
      total_options, total_areas, total_steps, total_planned_minutes, metadata_json,
      operational_status, completed_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7,
      $8, $9, $10, $11,
      $12, $13, $14, $15, $16,
      $17, $18, $19, $20, $21::jsonb,
      $22, $23
    )
    RETURNING id, created_at`,
    [
      row.id,
      row.code,
      row.name,
      row.client_name,
      row.vehicle,
      row.model_version,
      row.plate,
      row.initial_notes,
      row.responsible,
      row.estimated_deadline,
      row.priority,
      row.origin_register,
      row.base_ref_snapshot,
      row.base_code_snapshot,
      row.base_name_snapshot,
      row.base_version_snapshot,
      row.total_options,
      row.total_areas,
      row.total_steps,
      row.total_planned_minutes,
      row.metadata_json === null || row.metadata_json === undefined
        ? null
        : JSON.stringify(row.metadata_json),
      row.operational_status,
      row.completed_at,
    ],
  )
  const out = r.rows[0]
  if (!out) throw new Error('insert conveyor failed')
  return { id: out.id, created_at: out.created_at.toISOString() }
}

export async function insertConveyorNode(
  client: pg.PoolClient,
  row: InsertConveyorNodeRow,
): Promise<void> {
  await client.query(
    `INSERT INTO conveyor_nodes (
      id, conveyor_id, parent_id, root_id, node_type, source_origin,
      code, name, description, order_index, level_depth, is_active,
      planned_minutes, planned_quantity, default_responsible_id, required, source_key, metadata_json,
      operational_status, operational_completed_at, operational_completed_by
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9, $10, $11, $12,
      $13, $14, $15, $16, $17, $18::jsonb,
      $19::varchar, $20::timestamptz, $21::uuid
    )`,
    [
      row.id,
      row.conveyor_id,
      row.parent_id,
      row.root_id,
      row.node_type,
      row.source_origin,
      row.code,
      row.name,
      row.description,
      row.order_index,
      row.level_depth,
      row.is_active,
      row.planned_minutes,
      row.planned_quantity,
      row.default_responsible_id,
      row.required,
      row.source_key,
      row.metadata_json === null || row.metadata_json === undefined
        ? null
        : JSON.stringify(row.metadata_json),
      row.operational_status,
      row.operational_completed_at,
      row.operational_completed_by,
    ],
  )
}

export function newNodeId(): string {
  return randomUUID()
}

export type ListConveyorsFilters = {
  q?: string
  priority?: 'alta' | 'media' | 'baixa'
  responsible?: string
  operationalStatus?: ConveyorOperationalStatusDb
  /** Recorte do Painel operacional; ausente = `operacional`. */
  view?: ConveyorPanelView
}

/**
 * Escopo de visibilidade da listagem do Painel Operacional, derivado no servidor
 * a partir do usuário autenticado (nunca de parâmetro do cliente).
 * - `ALL`: comportamento global (gestor, admin e demais perfis não-colaborador).
 * - `COLLABORATOR`: somente esteiras com atividade (STEP ativo) alocada diretamente ao colaborador.
 */
export type ListConveyorsScope =
  | { kind: 'ALL' }
  | { kind: 'COLLABORATOR'; collaboratorId: string }

export async function listConveyors(
  pool: pg.Pool,
  filters: ListConveyorsFilters,
  scope: ListConveyorsScope,
  /** Instante de referência para o mês corrente; omitido = `now()` (uso em testes). */
  referenceNow: Date | null = null,
): Promise<ConveyorListRow[]> {
  const conditions: string[] = ['conveyors.deleted_at IS NULL']
  const params: unknown[] = [referenceNow ? referenceNow.toISOString() : null]
  let n = 2

  const view = filters.view ?? 'operacional'
  if (view === 'operacional') {
    conditions.push(`ps.panel_section = 'OPERACIONAL'`)
  } else if (view === 'historico') {
    conditions.push(`ps.panel_section = 'HISTORICO'`)
  }

  if (scope.kind === 'COLLABORATOR') {
    // EXISTS correlacionado: não duplica a esteira quando o colaborador tem várias atividades nela.
    // Somente alocação direta (assignment_type COLLABORATOR); alocação por equipe não conta.
    conditions.push(
      `EXISTS (
        SELECT 1
        FROM conveyor_node_assignees cna
        INNER JOIN conveyor_nodes cn ON cn.id = cna.conveyor_node_id
        WHERE cna.conveyor_id = conveyors.id
          AND cn.conveyor_id = conveyors.id
          AND cna.deleted_at IS NULL
          AND cna.assignment_type = 'COLLABORATOR'
          AND cna.collaborator_id = $${n}::uuid
          AND cn.node_type = 'STEP'
          AND cn.is_active = TRUE
          AND cn.deleted_at IS NULL
      )`,
    )
    params.push(scope.collaboratorId)
    n++
  }

  const q = filters.q?.trim() ?? ''
  if (q.length > 0) {
    conditions.push(
      `(name ILIKE $${n} OR COALESCE(code, '') ILIKE $${n} OR COALESCE(client_name, '') ILIKE $${n})`,
    )
    params.push(`%${q}%`)
    n++
  }

  if (filters.priority !== undefined) {
    conditions.push(`priority = $${n}`)
    params.push(filters.priority)
    n++
  }

  const resp = filters.responsible?.trim() ?? ''
  if (resp.length > 0) {
    conditions.push(`COALESCE(responsible, '') ILIKE $${n}`)
    params.push(`%${resp}%`)
    n++
  }

  if (filters.operationalStatus !== undefined) {
    conditions.push(`operational_status = $${n}`)
    params.push(filters.operationalStatus)
    n++
  }

  const sql = `
    SELECT
      id::text,
      code,
      name,
      client_name,
      responsible,
      priority,
      origin_register,
      created_at,
      operational_status,
      completed_at,
      estimated_deadline,
      to_char(conveyors.planned_start_date, 'YYYY-MM-DD') AS planned_start_date,
      to_char(conveyors.planned_end_date, 'YYYY-MM-DD') AS planned_end_date,
      total_steps,
      ps.panel_section,
      ps.panel_section_manual
    FROM conveyors
    ${conveyorPanelSectionJoinsSql('$1')}
    WHERE ${conditions.join(' AND ')}
    ORDER BY created_at DESC
  `

  const r = await pool.query<{
    id: string
    code: string | null
    name: string
    client_name: string | null
    responsible: string | null
    priority: 'alta' | 'media' | 'baixa'
    origin_register: 'MANUAL' | 'BASE' | 'HYBRID'
    created_at: Date
    operational_status: ConveyorOperationalStatusDb
    completed_at: Date | null
    estimated_deadline: string | null
    planned_start_date: string | null
    planned_end_date: string | null
    total_steps: number
    panel_section: ConveyorPanelSection
    panel_section_manual: boolean
  }>(sql, params)

  return r.rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    client_name: row.client_name,
    responsible: row.responsible,
    priority: row.priority,
    origin_register: row.origin_register,
    created_at: row.created_at.toISOString(),
    operational_status: row.operational_status,
    completed_at: row.completed_at ? row.completed_at.toISOString() : null,
    estimated_deadline: row.estimated_deadline,
    planned_start_date: row.planned_start_date,
    planned_end_date: row.planned_end_date,
    total_steps: row.total_steps,
    panel_section: row.panel_section,
    panel_section_manual: row.panel_section_manual,
  }))
}

export async function countActiveTimeEntriesByConveyor(
  pool: pg.Pool,
  conveyorId: string,
): Promise<number> {
  const r = await pool.query<{ c: string }>(
    `
    SELECT COUNT(*)::text AS c
    FROM conveyor_time_entries
    WHERE conveyor_id = $1::uuid AND deleted_at IS NULL
    `,
    [conveyorId],
  )
  const raw = r.rows[0]?.c ?? '0'
  return Number.parseInt(raw, 10) || 0
}

/** Dependências que impedem exclusão física (Alternativa B do GATE). */
export type ConveyorDeleteBlockingDeps = {
  hasTimeEntries: boolean
  hasOperationalWorkPlanItems: boolean
  hasConveyorOperationalPlans: boolean
  hasConveyorOperationalPlanItems: boolean
}

export async function findConveyorDeleteBlockingDeps(
  pool: pg.Pool,
  conveyorId: string,
): Promise<ConveyorDeleteBlockingDeps> {
  const r = await pool.query<{
    has_time_entries: boolean
    has_work_plan_items: boolean
    has_cop_plans: boolean
    has_cop_items: boolean
  }>(
    `
    SELECT
      EXISTS (
        SELECT 1 FROM conveyor_time_entries
        WHERE conveyor_id = $1::uuid AND deleted_at IS NULL
      ) AS has_time_entries,
      EXISTS (
        SELECT 1 FROM operational_work_plan_items
        WHERE conveyor_id = $1::uuid AND deleted_at IS NULL
      ) AS has_work_plan_items,
      EXISTS (
        SELECT 1 FROM conveyor_operational_plans
        WHERE conveyor_id = $1::uuid AND deleted_at IS NULL
      ) AS has_cop_plans,
      EXISTS (
        SELECT 1 FROM conveyor_operational_plan_items
        WHERE conveyor_id = $1::uuid AND deleted_at IS NULL
      ) AS has_cop_items
    `,
    [conveyorId],
  )
  const row = r.rows[0]
  return {
    hasTimeEntries: row?.has_time_entries ?? false,
    hasOperationalWorkPlanItems: row?.has_work_plan_items ?? false,
    hasConveyorOperationalPlans: row?.has_cop_plans ?? false,
    hasConveyorOperationalPlanItems: row?.has_cop_items ?? false,
  }
}

/**
 * Exclusão física da esteira: remove alocações e o cabeçalho.
 * `conveyor_nodes`, eventos e análises ARGOS seguem por ON DELETE CASCADE.
 */
export async function physicalDeleteConveyor(
  client: pg.PoolClient,
  conveyorId: string,
): Promise<boolean> {
  await client.query(
    `DELETE FROM conveyor_node_assignees WHERE conveyor_id = $1::uuid`,
    [conveyorId],
  )
  const r = await client.query(
    `DELETE FROM conveyors WHERE id = $1::uuid AND deleted_at IS NULL`,
    [conveyorId],
  )
  return (r.rowCount ?? 0) > 0
}

/**
 * Remove alocações e nós da esteira (para substituir a estrutura).
 * Exige que não existam apontamentos (`conveyor_time_entries`) ativos.
 */
export async function deleteConveyorAssigneesAndNodes(
  client: pg.PoolClient,
  conveyorId: string,
): Promise<void> {
  await client.query(
    `DELETE FROM conveyor_node_assignees WHERE conveyor_id = $1::uuid`,
    [conveyorId],
  )
  await client.query(
    `
    DELETE FROM conveyor_nodes
    WHERE conveyor_id = $1::uuid AND node_type = 'STEP'
    `,
    [conveyorId],
  )
  await client.query(
    `
    DELETE FROM conveyor_nodes
    WHERE conveyor_id = $1::uuid AND node_type = 'AREA'
    `,
    [conveyorId],
  )
  await client.query(
    `
    DELETE FROM conveyor_nodes
    WHERE conveyor_id = $1::uuid AND node_type = 'OPTION'
    `,
    [conveyorId],
  )
}

export type PatchConveyorDadosFields = {
  name?: string
  client_name?: string | null
  vehicle?: string | null
  model_version?: string | null
  plate?: string | null
  initial_notes?: string | null
  responsible?: string | null
  estimated_deadline?: string | null
  priority?: 'alta' | 'media' | 'baixa'
  metadata_json?: unknown | null
}

export async function updateConveyorDados(
  pool: pg.Pool | pg.PoolClient,
  conveyorId: string,
  patch: PatchConveyorDadosFields,
): Promise<ConveyorDetailRow | null> {
  const sets: string[] = ['updated_at = now()']
  const params: unknown[] = []
  let n = 1

  if (patch.name !== undefined) {
    sets.push(`name = $${n}`)
    params.push(patch.name)
    n++
  }
  if (patch.client_name !== undefined) {
    sets.push(`client_name = $${n}`)
    params.push(patch.client_name)
    n++
  }
  if (patch.vehicle !== undefined) {
    sets.push(`vehicle = $${n}`)
    params.push(patch.vehicle)
    n++
  }
  if (patch.model_version !== undefined) {
    sets.push(`model_version = $${n}`)
    params.push(patch.model_version)
    n++
  }
  if (patch.plate !== undefined) {
    sets.push(`plate = $${n}`)
    params.push(patch.plate)
    n++
  }
  if (patch.initial_notes !== undefined) {
    sets.push(`initial_notes = $${n}`)
    params.push(patch.initial_notes)
    n++
  }
  if (patch.responsible !== undefined) {
    sets.push(`responsible = $${n}`)
    params.push(patch.responsible)
    n++
  }
  if (patch.estimated_deadline !== undefined) {
    sets.push(`estimated_deadline = $${n}`)
    params.push(patch.estimated_deadline)
    n++
  }
  if (patch.priority !== undefined) {
    sets.push(`priority = $${n}`)
    params.push(patch.priority)
    n++
  }
  if (patch.metadata_json !== undefined) {
    sets.push(`metadata_json = $${n}::jsonb`)
    params.push(
      patch.metadata_json === null || patch.metadata_json === undefined
        ? null
        : JSON.stringify(patch.metadata_json),
    )
    n++
  }

  params.push(conveyorId)
  const idParam = n

  const r = await pool.query<{
    id: string
    code: string | null
    name: string
    client_name: string | null
    vehicle: string | null
    model_version: string | null
    plate: string | null
    initial_notes: string | null
    responsible: string | null
    priority: 'alta' | 'media' | 'baixa'
    origin_register: 'MANUAL' | 'BASE' | 'HYBRID'
    base_ref_snapshot: string | null
    base_code_snapshot: string | null
    base_name_snapshot: string | null
    base_version_snapshot: number | null
    metadata_json: unknown | null
    operational_status: ConveyorOperationalStatusDb
    created_at: Date
    completed_at: Date | null
    estimated_deadline: string | null
    planned_start_date: string | null
    planned_end_date: string | null
    total_options: number
    total_areas: number
    total_steps: number
    total_planned_minutes: number
  }>(
    `
    UPDATE conveyors SET
      ${sets.join(', ')}
    WHERE id = $${idParam}::uuid AND deleted_at IS NULL
    RETURNING
      id::text,
      code,
      name,
      client_name,
      vehicle,
      model_version,
      plate,
      initial_notes,
      responsible,
      priority,
      origin_register,
      base_ref_snapshot,
      base_code_snapshot,
      base_name_snapshot,
      base_version_snapshot,
      metadata_json,
      operational_status,
      created_at,
      completed_at,
      estimated_deadline,
      to_char(planned_start_date, 'YYYY-MM-DD') AS planned_start_date,
      to_char(planned_end_date, 'YYYY-MM-DD') AS planned_end_date,
      total_options,
      total_areas,
      total_steps,
      total_planned_minutes
    `,
    params,
  )
  const row = r.rows[0]
  if (!row) return null
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    client_name: row.client_name,
    vehicle: row.vehicle,
    model_version: row.model_version,
    plate: row.plate,
    initial_notes: row.initial_notes,
    responsible: row.responsible,
    priority: row.priority,
    origin_register: row.origin_register,
    base_ref_snapshot: row.base_ref_snapshot,
    base_code_snapshot: row.base_code_snapshot,
    base_name_snapshot: row.base_name_snapshot,
    base_version_snapshot: row.base_version_snapshot,
    metadata_json: row.metadata_json,
    operational_status: row.operational_status,
    created_at: row.created_at.toISOString(),
    completed_at: row.completed_at ? row.completed_at.toISOString() : null,
    estimated_deadline: row.estimated_deadline,
    planned_start_date: row.planned_start_date,
    planned_end_date: row.planned_end_date,
    total_options: row.total_options,
    total_areas: row.total_areas,
    total_steps: row.total_steps,
    total_planned_minutes: row.total_planned_minutes,
  }
}

export async function updateConveyorStructureMeta(
  client: pg.PoolClient,
  conveyorId: string,
  row: {
    origin_register: 'MANUAL' | 'BASE' | 'HYBRID'
    base_ref_snapshot: string | null
    base_code_snapshot: string | null
    base_name_snapshot: string | null
    base_version_snapshot: number | null
    metadata_json: unknown | null
    total_options: number
    total_areas: number
    total_steps: number
    total_planned_minutes: number
  },
): Promise<void> {
  await client.query(
    `
    UPDATE conveyors SET
      origin_register = $2::varchar,
      base_ref_snapshot = $3,
      base_code_snapshot = $4,
      base_name_snapshot = $5,
      base_version_snapshot = $6,
      metadata_json = $7::jsonb,
      total_options = $8,
      total_areas = $9,
      total_steps = $10,
      total_planned_minutes = $11,
      updated_at = now()
    WHERE id = $1::uuid AND deleted_at IS NULL
    `,
    [
      conveyorId,
      row.origin_register,
      row.base_ref_snapshot,
      row.base_code_snapshot,
      row.base_name_snapshot,
      row.base_version_snapshot,
      row.metadata_json === null || row.metadata_json === undefined
        ? null
        : JSON.stringify(row.metadata_json),
      row.total_options,
      row.total_areas,
      row.total_steps,
      row.total_planned_minutes,
    ],
  )
}

export type UpdateConveyorNodeStructureFields = {
  name: string
  order_index: number
  source_origin: 'manual' | 'reaproveitada' | 'base'
  parent_id: string | null
  root_id: string
  planned_minutes: number | null
  /** Quando informado, persiste `planned_quantity`. OPTION/AREA omitem o campo. */
  planned_quantity?: number
  required: boolean
  source_key: string | null
  metadata_json?: unknown | null
}

/** Atualiza campos estruturais do nó. Não altera operational_status / COMPLETED / ABORTED. */
export async function updateConveyorNodeStructureFields(
  client: pg.PoolClient,
  input: {
    conveyorId: string
    nodeId: string
    fields: UpdateConveyorNodeStructureFields
  },
): Promise<boolean> {
  const f = input.fields
  const r = await client.query<{ id: string }>(
    `
    UPDATE conveyor_nodes SET
      name = $3,
      order_index = $4,
      source_origin = $5,
      parent_id = $6,
      root_id = $7,
      planned_minutes = $8,
      planned_quantity = CASE
        WHEN $13::boolean THEN $14::int
        ELSE planned_quantity
      END,
      required = $9,
      source_key = $10,
      metadata_json = CASE
        WHEN $11::boolean THEN $12::jsonb
        ELSE metadata_json
      END,
      updated_at = now()
    WHERE id = $2::uuid
      AND conveyor_id = $1::uuid
      AND deleted_at IS NULL
    RETURNING id::text
    `,
    [
      input.conveyorId,
      input.nodeId,
      f.name,
      f.order_index,
      f.source_origin,
      f.parent_id,
      f.root_id,
      f.planned_minutes,
      f.required,
      f.source_key,
      f.metadata_json !== undefined,
      f.metadata_json === null || f.metadata_json === undefined
        ? null
        : JSON.stringify(f.metadata_json),
      f.planned_quantity !== undefined,
      f.planned_quantity ?? null,
    ],
  )
  return Boolean(r.rows[0])
}

/** Soft-deactivate: is_active = false (preserva histórico / FKs). */
export async function softDeactivateConveyorNodes(
  client: pg.PoolClient,
  input: { conveyorId: string; nodeIds: string[] },
): Promise<number> {
  if (input.nodeIds.length === 0) return 0
  const r = await client.query(
    `
    UPDATE conveyor_nodes SET
      is_active = FALSE,
      updated_at = now()
    WHERE conveyor_id = $1::uuid
      AND deleted_at IS NULL
      AND id = ANY($2::uuid[])
    `,
    [input.conveyorId, input.nodeIds],
  )
  return r.rowCount ?? 0
}

/**
 * Hard-delete subárvore de nós (assignees primeiro; nós bottom-up STEP→AREA→OPTION).
 * Exige ausência de deps (time entries / planos) — senão FK RESTRICT.
 */
export async function hardDeleteConveyorNodeSubtree(
  client: pg.PoolClient,
  input: { conveyorId: string; nodeIds: string[] },
): Promise<void> {
  if (input.nodeIds.length === 0) return
  await client.query(
    `DELETE FROM conveyor_node_assignees
     WHERE conveyor_id = $1::uuid
       AND conveyor_node_id = ANY($2::uuid[])`,
    [input.conveyorId, input.nodeIds],
  )
  await client.query(
    `
    DELETE FROM conveyor_nodes
    WHERE conveyor_id = $1::uuid
      AND node_type = 'STEP'
      AND id = ANY($2::uuid[])
    `,
    [input.conveyorId, input.nodeIds],
  )
  await client.query(
    `
    DELETE FROM conveyor_nodes
    WHERE conveyor_id = $1::uuid
      AND node_type = 'AREA'
      AND id = ANY($2::uuid[])
    `,
    [input.conveyorId, input.nodeIds],
  )
  await client.query(
    `
    DELETE FROM conveyor_nodes
    WHERE conveyor_id = $1::uuid
      AND node_type = 'OPTION'
      AND id = ANY($2::uuid[])
    `,
    [input.conveyorId, input.nodeIds],
  )
}

/** Hard-delete assignees de STEPs matched (sync delete+reinsert). */
export async function hardDeleteAssigneesForNodes(
  client: pg.PoolClient,
  input: { conveyorId: string; nodeIds: string[] },
): Promise<void> {
  if (input.nodeIds.length === 0) return
  await client.query(
    `DELETE FROM conveyor_node_assignees
     WHERE conveyor_id = $1::uuid
       AND conveyor_node_id = ANY($2::uuid[])`,
    [input.conveyorId, input.nodeIds],
  )
}

/**
 * Deps por node ids: time_entries ativos OR work_plan_items OR operational_plan_items.
 * Retorna o subconjunto de ids que possuem pelo menos uma dep.
 */
/**
 * Nós com histórico/deps que impedem hard delete na edição incremental:
 * time entries, itens de plano, eventos operacionais, ou STEP COMPLETED/ABORTED.
 */
export async function findNodeIdsWithStructureDeps(
  client: pg.Pool | pg.PoolClient,
  nodeIds: string[],
): Promise<Set<string>> {
  if (nodeIds.length === 0) return new Set()
  const r = await client.query<{ node_id: string }>(
    `
    SELECT DISTINCT x.node_id::text AS node_id
    FROM (
      SELECT conveyor_node_id AS node_id
        FROM conveyor_time_entries
       WHERE conveyor_node_id = ANY($1::uuid[])
         AND deleted_at IS NULL
      UNION
      SELECT activity_node_id AS node_id
        FROM operational_work_plan_items
       WHERE activity_node_id = ANY($1::uuid[])
         AND deleted_at IS NULL
      UNION
      SELECT activity_node_id AS node_id
        FROM conveyor_operational_plan_items
       WHERE activity_node_id = ANY($1::uuid[])
         AND deleted_at IS NULL
      UNION
      SELECT node_id AS node_id
        FROM conveyor_operational_events
       WHERE node_id = ANY($1::uuid[])
      UNION
      SELECT id AS node_id
        FROM conveyor_nodes
       WHERE id = ANY($1::uuid[])
         AND deleted_at IS NULL
         AND node_type = 'STEP'
         AND (
           operational_status IN ('COMPLETED', 'ABORTED')
           OR operational_completed_at IS NOT NULL
           OR aborted_at IS NOT NULL
         )
    ) x
    `,
    [nodeIds],
  )
  return new Set(r.rows.map((row) => row.node_id))
}

/** Lock do cabeçalho da esteira (FOR UPDATE) — início de TX de estrutura. */
export async function lockConveyorForStructureUpdate(
  client: pg.PoolClient,
  conveyorId: string,
): Promise<ConveyorDetailRow | null> {
  const r = await client.query<{
    id: string
    code: string | null
    name: string
    client_name: string | null
    vehicle: string | null
    model_version: string | null
    plate: string | null
    initial_notes: string | null
    responsible: string | null
    priority: 'alta' | 'media' | 'baixa'
    origin_register: 'MANUAL' | 'BASE' | 'HYBRID'
    base_ref_snapshot: string | null
    base_code_snapshot: string | null
    base_name_snapshot: string | null
    base_version_snapshot: number | null
    metadata_json: unknown | null
    operational_status: ConveyorOperationalStatusDb
    created_at: Date
    completed_at: Date | null
    estimated_deadline: string | null
    planned_start_date: string | null
    planned_end_date: string | null
    total_options: number
    total_areas: number
    total_steps: number
    total_planned_minutes: number
  }>(
    `
    SELECT
      id::text,
      code,
      name,
      client_name,
      vehicle,
      model_version,
      plate,
      initial_notes,
      responsible,
      priority,
      origin_register,
      base_ref_snapshot,
      base_code_snapshot,
      base_name_snapshot,
      base_version_snapshot,
      metadata_json,
      operational_status,
      created_at,
      completed_at,
      estimated_deadline,
      to_char(planned_start_date, 'YYYY-MM-DD') AS planned_start_date,
      to_char(planned_end_date, 'YYYY-MM-DD') AS planned_end_date,
      total_options,
      total_areas,
      total_steps,
      total_planned_minutes
    FROM conveyors
    WHERE id = $1::uuid AND deleted_at IS NULL
    FOR UPDATE
    `,
    [conveyorId],
  )
  const row = r.rows[0]
  if (!row) return null
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    client_name: row.client_name,
    vehicle: row.vehicle,
    model_version: row.model_version,
    plate: row.plate,
    initial_notes: row.initial_notes,
    responsible: row.responsible,
    priority: row.priority,
    origin_register: row.origin_register,
    base_ref_snapshot: row.base_ref_snapshot,
    base_code_snapshot: row.base_code_snapshot,
    base_name_snapshot: row.base_name_snapshot,
    base_version_snapshot: row.base_version_snapshot,
    metadata_json: row.metadata_json,
    operational_status: row.operational_status,
    created_at: row.created_at.toISOString(),
    completed_at: row.completed_at ? row.completed_at.toISOString() : null,
    estimated_deadline: row.estimated_deadline,
    planned_start_date: row.planned_start_date,
    planned_end_date: row.planned_end_date,
    total_options: row.total_options,
    total_areas: row.total_areas,
    total_steps: row.total_steps,
    total_planned_minutes: row.total_planned_minutes,
  }
}
