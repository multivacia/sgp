import { Router } from 'express'
import type pg from 'pg'
import { z } from 'zod'
import { requireAuth } from '../auth/auth.middleware.js'
import { requirePermission } from '../permissions/permissions.middleware.js'
import { insertAdminAuditEvent } from '../admin-audit/admin-audit.repository.js'
import { asyncRoute } from '../../shared/asyncRoute.js'
import { ok } from '../../shared/http/ok.js'
import { AppError } from '../../shared/errors/AppError.js'
import { ErrorCodes } from '../../shared/errors/errorCodes.js'
import { isValidDateOnly, resolveExtraEntryDate, resolveTimeEntryEntryAt, parseEntryAtInput } from '../../shared/operationalWorkDate.js'

const date = z.string().refine(isValidDateOnly, 'Data inválida.')
export const managedQuery = z.object({
  collaboratorId: z.string().uuid(),
  from: date,
  to: date,
  os: z.string().trim().max(150).default(''),
  offset: z.coerce.number().int().min(0).max(1000000).default(0),
}).refine(q => q.from <= q.to, 'Data final anterior à inicial.')
export const managedPatch = z.object({
  expectedUpdatedAt: z.string().datetime({ offset: true }),
  reason: z.string().trim().min(1).max(4000),
  minutes: z.number().int().min(1).max(2147483647).optional(),
  executedQuantity: z.number().int().min(0).max(2147483647).nullable().optional(),
  workDate: date.optional(),
}).strict().refine(b => b.minutes !== undefined || b.executedQuantity !== undefined || b.workDate !== undefined, 'Informe uma alteração.')
const target = z.object({ kind: z.enum(['conveyor', 'extra']), id: z.string().uuid() })

export function managedTimeEntriesRouter(): Router {
  const r = Router()
  const auth = [requireAuth(), requirePermission('time_entries.edit_any')]
  r.get('/managed-time-entries/collaborators', ...auth, asyncRoute(async (req, res) => {
    const pool = req.app.locals.pool as pg.Pool
    const result = await pool.query('SELECT id, full_name AS "fullName" FROM collaborators ORDER BY full_name, id')
    res.json(ok(result.rows))
  }))
  r.get('/managed-time-entries', ...auth, asyncRoute(async (req, res) => {
    const q = managedQuery.parse(req.query)
    const pool = req.app.locals.pool as pg.Pool
    const result = await pool.query(
      "WITH entries AS (" +
      " SELECT 'conveyor'::text AS kind, e.id, cv.code AS os, n.name AS activity, e.minutes, e.executed_quantity AS quantity," +
      " (e.entry_at AT TIME ZONE 'America/Sao_Paulo')::date AS work_date, e.updated_at, e.created_at," +
      " CASE WHEN e.metadata_json->>'accessChannel' = 'PRODUCTION_AVATAR_PIN' THEN 'Modo Fábrica' WHEN e.metadata_json->>'isDelegated' = 'true' THEN 'Gestor' ELSE 'Web' END AS origin" +
      " FROM conveyor_time_entries e JOIN conveyors cv ON cv.id=e.conveyor_id JOIN conveyor_nodes n ON n.id=e.conveyor_node_id" +
      " WHERE e.collaborator_id=$1 AND e.deleted_at IS NULL AND e.entry_at >= ($2::date::timestamp AT TIME ZONE 'America/Sao_Paulo') AND e.entry_at < (($3::date+1)::timestamp AT TIME ZONE 'America/Sao_Paulo')" +
      " AND ($4='' OR strpos(lower(coalesce(cv.code,'')),lower($4))>0)" +
      " UNION ALL SELECT 'extra', e.id, NULL, d.description, e.minutes, NULL, e.entry_date, e.updated_at, e.created_at," +
      " CASE WHEN e.origin='PRODUCTION' THEN 'Modo Fábrica' ELSE 'Web' END" +
      " FROM operational_extra_time_entries e JOIN operational_extra_time_entry_descriptions d ON d.id=e.description_id" +
      " WHERE e.collaborator_id=$1 AND e.deleted_at IS NULL AND e.entry_date BETWEEN $2::date AND $3::date AND $4=''" +
      ") SELECT kind,id,os,activity,minutes,quantity,work_date::text AS \"workDate\",updated_at AS \"updatedAt\",origin" +
      " FROM entries ORDER BY work_date DESC,created_at DESC,kind,id LIMIT 101 OFFSET $5",
      [q.collaboratorId,q.from,q.to,q.os,q.offset],
    )
    res.json(ok({items:result.rows.slice(0,100),hasMore:result.rows.length>100}))
  }))
  r.patch('/managed-time-entries/:kind/:id', ...auth, asyncRoute(async (req, res) => {
    const t = target.parse(req.params)
    const b = managedPatch.parse(req.body)
    const extra = t.kind === 'extra'
    if (extra && b.executedQuantity !== undefined) throw new AppError('Apontamento extra esteira não possui quantidade.',422,ErrorCodes.VALIDATION_ERROR)
    const newDate = b.workDate === undefined ? undefined : resolveExtraEntryDate(b.workDate)
    const pool = req.app.locals.pool as pg.Pool
    const client = await pool.connect()
    const table = extra ? 'operational_extra_time_entries' : 'conveyor_time_entries'
    try {
      await client.query('BEGIN')
      const old = (await client.query(
        'SELECT *, '+(extra?'entry_date':'(entry_at AT TIME ZONE \'America/Sao_Paulo\')::date')+'::text AS work_date FROM '+table+' WHERE id=$1 AND deleted_at IS NULL FOR UPDATE',
        [t.id])).rows[0]
      if (!old) throw new AppError('Apontamento não encontrado.',404,ErrorCodes.NOT_FOUND)
      if (new Date(old.updated_at).getTime() !== new Date(b.expectedUpdatedAt).getTime()) throw new AppError('O apontamento foi alterado. Atualize a consulta.',409,ErrorCodes.CONFLICT)
      const changes: {field:string; column:string; before:unknown; after:unknown; db:unknown}[] = []
      if (b.minutes !== undefined && b.minutes !== old.minutes) changes.push({field:'minutes',column:'minutes',before:old.minutes,after:b.minutes,db:b.minutes})
      if (b.executedQuantity !== undefined && b.executedQuantity !== old.executed_quantity) changes.push({field:'executed_quantity',column:'executed_quantity',before:old.executed_quantity,after:b.executedQuantity,db:b.executedQuantity})
      if (newDate !== undefined && newDate !== old.work_date) changes.push({field:'work_date',column:extra?'entry_date':'entry_at',before:old.work_date,after:newDate,db:extra?newDate:resolveTimeEntryEntryAt(parseEntryAtInput(newDate))})
      if (changes.length) {
        await client.query('UPDATE '+table+' SET '+changes.map((c,i)=>c.column+'=$'+(i+2)).join(', ')+', updated_at=clock_timestamp() WHERE id=$1',[t.id,...changes.map(c=>c.db)])
        for (const c of changes) await insertAdminAuditEvent(client,{
          eventType:'time_entry_edited_by_manager',actorUserId:req.authUser!.id,targetUserId:null,targetCollaboratorId:old.collaborator_id,
          metadata:{entry_type:t.kind,time_entry_id:t.id,target_collaborator_id:old.collaborator_id,reason:b.reason,field:c.field,previous_value:c.before,new_value:c.after,...(extra?{}:{conveyor_id:old.conveyor_id,step_node_id:old.conveyor_node_id})}
        })
      }
      await client.query('COMMIT')
      res.json(ok({updated:changes.length>0}))
    } catch(e) {
      await client.query('ROLLBACK')
      throw e
    } finally {client.release()}
  }))
  return r
}
