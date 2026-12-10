import { Router, type Request, type Response } from 'express'
import type pg from 'pg'
import { z } from 'zod'
import { requireAuth } from '../auth/auth.middleware.js'
import { requireAnyPermission, requirePermission } from '../permissions/permissions.middleware.js'
import { insertAdminAuditEvent } from '../admin-audit/admin-audit.repository.js'
import { asyncRoute } from '../../shared/asyncRoute.js'
import { AppError } from '../../shared/errors/AppError.js'
import { ErrorCodes } from '../../shared/errors/errorCodes.js'
import { ok } from '../../shared/http/ok.js'
import { serviceDeleteConveyorTimeEntryAsAppUser } from '../conveyors/conveyorAssignments.service.js'
import { managerExtraTimeEntryPatchSchema, managerTimeEntriesQuerySchema, managerTimeEntryDeleteSchema, managerConveyorTimeEntryDeleteSchema } from './manager-time-entries.schemas.js'

const PAGE_SIZE = 100

async function listCollaborators(req: Request, res: Response): Promise<void> {
  const pool = req.app.locals.pool as pg.Pool
  const result = await pool.query<{ id: string; fullName: string }>(
    'SELECT id::text, full_name AS "fullName" FROM collaborators WHERE deleted_at IS NULL ORDER BY full_name, id',
  )
  res.json(ok(result.rows))
}

type EntryRow = {
  id: string
  kind: 'CONVEYOR' | 'EXTRA'
  workDate: string
  conveyorId: string | null
  osCode: string | null
  conveyorName: string | null
  stepNodeId: string | null
  activity: string
  minutes: number
  executedQuantity: number | null
  notes: string | null
  updatedAt: Date
  origin: string | null
  activityStatus: string | null
  activityCompletedAt: Date | null
  conveyorStatus: string | null
}

async function listEntries(req: Request, res: Response): Promise<void> {
  const pool = req.app.locals.pool as pg.Pool
  const q = managerTimeEntriesQuerySchema.parse(req.query)
  // Mesma referência de dia operacional da jornada. O filtro por OS exclui
  // extra esteira, que não possui OS. A página seguinte usa a mesma ordenação.
  const result = await pool.query<EntryRow>(
    `SELECT id, kind, "workDate", "conveyorId", "osCode", "conveyorName",
            "stepNodeId", activity, minutes, "executedQuantity", notes, "updatedAt", origin,
            "activityStatus", "activityCompletedAt", "conveyorStatus"
       FROM (
         SELECT cte.id::text, 'CONVEYOR'::text AS kind,
           to_char(cte.entry_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM-DD') AS "workDate",
           cv.id::text AS "conveyorId", cv.code::text AS "osCode", cv.name AS "conveyorName",
           step.id::text AS "stepNodeId", step.name AS activity,
           cte.minutes, cte.executed_quantity AS "executedQuantity", cte.notes,
           cte.updated_at AS "updatedAt", cte.created_at AS created_at, NULL::text AS origin,
           step.operational_status::text AS "activityStatus", step.operational_completed_at AS "activityCompletedAt", cv.operational_status::text AS "conveyorStatus"
         FROM conveyor_time_entries cte
         INNER JOIN conveyors cv ON cv.id = cte.conveyor_id AND cv.deleted_at IS NULL
         INNER JOIN conveyor_nodes step ON step.id = cte.conveyor_node_id AND step.deleted_at IS NULL
         WHERE cte.collaborator_id = $1::uuid AND cte.deleted_at IS NULL
           AND cte.entry_at >= ($2::date::timestamp AT TIME ZONE 'America/Sao_Paulo')
           AND cte.entry_at < (($3::date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo')
           AND ($4::text = '' OR strpos(lower(concat_ws(' ', cv.code, cv.name)), lower($4::text)) > 0)
         UNION ALL
         SELECT e.id::text, 'EXTRA'::text,
           to_char(e.entry_date, 'YYYY-MM-DD'), NULL::text, NULL::text, NULL::text,
           NULL::text, d.description, e.minutes, NULL::integer, e.notes, e.updated_at,
           e.created_at, e.origin, NULL::text, NULL::timestamptz, NULL::text
         FROM operational_extra_time_entries e
         INNER JOIN operational_extra_time_entry_descriptions d ON d.id = e.description_id
         WHERE e.collaborator_id = $1::uuid AND e.deleted_at IS NULL
           AND e.entry_date BETWEEN $2::date AND $3::date AND $4::text = ''
       ) entries
       ORDER BY "workDate" DESC, created_at DESC, kind, id
       LIMIT $5::int OFFSET $6::int`,
    [q.collaboratorId, q.from, q.to, q.os, PAGE_SIZE + 1, q.offset],
  )
  res.json(ok({
    items: result.rows.slice(0, PAGE_SIZE).map(row => ({ ...row, updatedAt: row.updatedAt.toISOString(), activityCompletedAt: row.activityCompletedAt?.toISOString() ?? null })),
    hasMore: result.rows.length > PAGE_SIZE,
  }))
}

async function patchExtraEntry(req: Request, res: Response): Promise<void> {
  const { id } = z.object({ id: z.string().uuid() }).parse(req.params)
  const body = managerExtraTimeEntryPatchSchema.parse(req.body)
  const pool = req.app.locals.pool as pg.Pool
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query<{ collaborator_id: string; minutes: number; updated_at: Date }>(
      'SELECT collaborator_id, minutes, updated_at FROM operational_extra_time_entries WHERE id = $1::uuid AND deleted_at IS NULL FOR UPDATE',
      [id],
    )
    const entry = result.rows[0]
    if (!entry) throw new AppError('Apontamento extra esteira não encontrado.', 404, ErrorCodes.NOT_FOUND)
    if (entry.updated_at.getTime() !== new Date(body.expectedUpdatedAt).getTime()) {
      throw new AppError('O apontamento foi alterado por outro usuário. Atualize a tela e tente novamente.', 409, ErrorCodes.CONFLICT)
    }
    await client.query(
      'UPDATE operational_extra_time_entries SET minutes = $1::int, updated_at = clock_timestamp() WHERE id = $2::uuid',
      [body.minutes, id],
    )
    await insertAdminAuditEvent(client, {
      eventType: 'time_entry_edited_by_manager',
      actorUserId: req.authUser!.id,
      targetUserId: null,
      targetCollaboratorId: entry.collaborator_id,
      metadata: {
        entry_kind: 'EXTRA',
        time_entry_id: id,
        target_collaborator_id: entry.collaborator_id,
        reason: body.reason,
        field: 'minutes',
        previous_value: entry.minutes,
        new_value: body.minutes,
      },
    })
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
  res.json(ok({ id }))
}

async function deleteConveyorEntry(req: Request, res: Response): Promise<void> {
  const params = z.object({
    conveyorId: z.string().uuid(),
    stepNodeId: z.string().uuid(),
    id: z.string().uuid(),
  }).parse(req.params)
  const body = managerConveyorTimeEntryDeleteSchema.parse(req.body)
  const pool = req.app.locals.pool as pg.Pool
  const result = await serviceDeleteConveyorTimeEntryAsAppUser(pool, {
    appUserId: req.authUser!.id,
    conveyorId: params.conveyorId,
    conveyorNodeId: params.stepNodeId,
    timeEntryId: params.id,
    reason: body.reason,
    expectedUpdatedAt: body.expectedUpdatedAt,
    activityDecision: { action: body.activityAction, expectedCompletedAt: body.expectedCompletedAt },
  })
  res.json(ok(result))
}

async function deleteExtraEntry(req: Request, res: Response): Promise<void> {
  const { id } = z.object({ id: z.string().uuid() }).parse(req.params)
  const body = managerTimeEntryDeleteSchema.parse(req.body)
  const pool = req.app.locals.pool as pg.Pool
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query<{ collaborator_id: string; minutes: number; updated_at: Date }>(
      'SELECT collaborator_id, minutes, updated_at FROM operational_extra_time_entries WHERE id = $1::uuid AND deleted_at IS NULL FOR UPDATE',
      [id],
    )
    const entry = result.rows[0]
    if (!entry) throw new AppError('Apontamento extra esteira não encontrado.', 404, ErrorCodes.NOT_FOUND)
    if (entry.updated_at.getTime() !== new Date(body.expectedUpdatedAt).getTime()) {
      throw new AppError('O apontamento foi alterado por outro usuário. Atualize a tela e tente novamente.', 409, ErrorCodes.CONFLICT)
    }
    await client.query(
      'UPDATE operational_extra_time_entries SET deleted_at = clock_timestamp(), updated_at = clock_timestamp() WHERE id = $1::uuid',
      [id],
    )
    await insertAdminAuditEvent(client, {
      eventType: 'time_entry_deleted_by_manager',
      actorUserId: req.authUser!.id,
      targetUserId: null,
      targetCollaboratorId: entry.collaborator_id,
      metadata: {
        entry_kind: 'EXTRA',
        time_entry_id: id,
        target_collaborator_id: entry.collaborator_id,
        reason: body.reason,
        previous_value: entry.minutes,
      },
    })
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
  res.json(ok({ deleted: true, id }))
}

export function managerTimeEntriesRouter(): Router {
  const router = Router()
  router.get('/manager-time-entries/collaborators', requireAuth(), requireAnyPermission('time_entries.edit_any', 'time_entries.delete_any'), asyncRoute(listCollaborators))
  router.get('/manager-time-entries', requireAuth(), requireAnyPermission('time_entries.edit_any', 'time_entries.delete_any'), asyncRoute(listEntries))
  router.patch('/manager-time-entries/extra/:id', requireAuth(), requirePermission('time_entries.edit_any'), asyncRoute(patchExtraEntry))
  router.delete('/manager-time-entries/conveyor/:conveyorId/:stepNodeId/:id', requireAuth(), requirePermission('time_entries.delete_any'), asyncRoute(deleteConveyorEntry))
  router.delete('/manager-time-entries/extra/:id', requireAuth(), requirePermission('time_entries.delete_any'), asyncRoute(deleteExtraEntry))
  return router
}
