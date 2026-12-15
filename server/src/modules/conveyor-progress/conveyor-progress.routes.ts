import { Router } from 'express'
import type pg from 'pg'
import { ok } from '../../shared/http/ok.js'
import { productionOverviewQuerySchema, serviceProductionOverview } from './production-overview.service.js'
import { buildProductionOverviewWorkbook } from './production-overview.export.js'
import { asyncRoute } from '../../shared/asyncRoute.js'
import { requireAuth } from '../auth/auth.middleware.js'
import { requirePermission } from '../permissions/permissions.middleware.js'
import { getConveyorProgress } from './conveyor-progress.controller.js'

export function conveyorProgressRouter(): Router {
  const r = Router()
  r.get(
    '/management/conveyor-progress',
    requireAuth(),
    requirePermission('conveyors.create'),
    asyncRoute(getConveyorProgress),
  )
  r.get('/management/production-overview', requireAuth(), requirePermission('conveyors.create'), asyncRoute(async (req, res) => {
    const q = productionOverviewQuerySchema.parse(req.query)
    res.setHeader('Cache-Control', 'no-store')
    res.json(ok(await serviceProductionOverview(req.app.locals.pool as pg.Pool, q)))
  }))
  r.get('/management/production-overview/export.xlsx', requireAuth(), requirePermission('conveyors.create'), asyncRoute(async (req, res) => {
    const q = productionOverviewQuerySchema.parse(req.query)
    const report = await serviceProductionOverview(req.app.locals.pool as pg.Pool, q)
    const buffer = await buildProductionOverviewWorkbook(report, q)
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', 'attachment; filename="SGP_Evolucao_e_Pendencias.xlsx"')
    res.send(buffer)
  }))
  return r
}
