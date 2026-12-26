import type { Request, Response } from 'express'
import type pg from 'pg'
import { z } from 'zod'
import { ok } from '../../shared/http/ok.js'
import {
  serviceGetKioskV2Conveyor,
  serviceListKioskV2Conveyors,
} from './production-kiosk-v2.service.js'

const conveyorParamsSchema = z.object({ conveyorId: z.string().uuid() })

/** GET /production/me/kiosk-v2/conveyors — carros com atividade apontável do colaborador. */
export async function getProductionKioskV2Conveyors(req: Request, res: Response): Promise<void> {
  const pool = req.app.locals.pool as pg.Pool
  const session = req.productionSession!
  const items = await serviceListKioskV2Conveyors(pool, session.collaboratorId)
  res.status(200).json(ok(items))
}

/** GET /production/me/kiosk-v2/conveyors/:conveyorId — tarefas do carro e atividades. */
export async function getProductionKioskV2Conveyor(req: Request, res: Response): Promise<void> {
  const pool = req.app.locals.pool as pg.Pool
  const session = req.productionSession!
  const { conveyorId } = conveyorParamsSchema.parse(req.params)
  const detail = await serviceGetKioskV2Conveyor(pool, {
    collaboratorId: session.collaboratorId,
    conveyorId,
  })
  res.status(200).json(ok(detail))
}
