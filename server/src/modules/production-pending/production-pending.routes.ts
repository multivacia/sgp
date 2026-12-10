import { Router } from 'express'
import type pg from 'pg'
import { asyncRoute } from '../../shared/asyncRoute.js'
import { requireAuth } from '../auth/auth.middleware.js'
import { requirePermission } from '../permissions/permissions.middleware.js'
import { ok } from '../../shared/http/ok.js'
import { pendingQuerySchema, serviceProductionPending } from './production-pending.service.js'
import { buildProductionPendingWorkbook } from './production-pending.export.js'

export function productionPendingRouter(): Router {
  const r = Router()
  r.get('/management/production-pending', requireAuth(), requirePermission('conveyors.create'), asyncRoute(async (req, res) => {
    const q = pendingQuerySchema.parse(req.query)
    res.setHeader('Cache-Control', 'no-store')
    res.json(ok(await serviceProductionPending(req.app.locals.pool as pg.Pool, q)))
  }))
  r.get('/management/production-pending/export.xlsx', requireAuth(), requirePermission('conveyors.create'), asyncRoute(async (req, res) => {
    const q = pendingQuerySchema.parse(req.query)
    const report = await serviceProductionPending(req.app.locals.pool as pg.Pool, q)
    const active = await (req.app.locals.pool as pg.Pool).query<{ full_name: string }>(
      'SELECT full_name FROM collaborators WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY full_name',
    )
    const buffer = await buildProductionPendingWorkbook(report, active.rows.map(row => row.full_name))
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', 'attachment; filename="Bravo_Pendencias_Consolidadas.xlsx"')
    res.send(buffer)
  }))
  return r
}
