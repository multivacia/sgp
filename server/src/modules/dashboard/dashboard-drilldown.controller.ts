import type { Request, Response } from 'express'
import type pg from 'pg'
import { z } from 'zod'
import { ok } from '../../shared/http/ok.js'
import { resolveDashboardPeriod } from './dashboard.period.js'
import { serviceDashboardDrillDown, serviceDashboardOperationalDrillSummary, type DashboardDrillView } from './dashboard-drilldown.service.js'

const periodFields = { startDate: z.string().min(1).max(64), endDate: z.string().min(1).max(64),
  offset: z.coerce.number().int().min(0).max(1000000).default(0) }
const operational = z.object({ ...periodFields, scope: z.enum([
  'em_elaboracao', 'aguardando_planejamento', 'em_planejamento', 'a_iniciar', 'em_andamento',
  'em_atraso', 'finalizadas', 'canceladas',
]) })
const executive = z.object({ ...periodFields, scope: z.enum(['ativas', 'finalizadas', 'em_atraso']) })

export function getDashboardDrillDown(view: DashboardDrillView) {
  return async (req: Request, res: Response): Promise<void> => {
    const q = (view === 'operational' ? operational : executive).parse(req.query)
    const period = resolveDashboardPeriod(q.startDate, q.endDate)!
    const data = await serviceDashboardDrillDown(req.app.locals.pool as pg.Pool, view, q.scope, period, q.offset)
    res.json(ok(data))
  }
}

export async function getDashboardOperationalDrillSummary(req: Request, res: Response): Promise<void> {
  res.json(ok(await serviceDashboardOperationalDrillSummary(req.app.locals.pool as pg.Pool)))
}
