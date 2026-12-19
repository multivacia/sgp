import type { Request, Response } from 'express'
import type pg from 'pg'
import { ok } from '../../shared/http/ok.js'
import {
  createOperationalHolidayBodySchema,
  listOperationalHolidaysQuerySchema,
  operationalHolidayIdParamSchema,
  updateOperationalHolidayBodySchema,
} from './operational-holidays.schemas.js'
import {
  serviceCreateOperationalHoliday,
  serviceListOperationalHolidays,
  serviceSetOperationalHolidayActive,
  serviceUpdateOperationalHoliday,
} from './operational-holidays.service.js'
import type { OperationalHolidayRow } from './operational-holidays.repository.js'

function rowToJson(row: OperationalHolidayRow) {
  return {
    id: row.id,
    holidayDate: row.holiday_date,
    description: row.description,
    kind: row.kind,
    isActive: row.is_active,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  }
}

export async function getOperationalHolidays(req: Request, res: Response): Promise<void> {
  const query = listOperationalHolidaysQuerySchema.parse(req.query)
  const pool = req.app.locals.pool as pg.Pool
  const data = (await serviceListOperationalHolidays(pool, query)).map(rowToJson)
  res.json(ok(data, { total: data.length }))
}

export async function postOperationalHoliday(req: Request, res: Response): Promise<void> {
  const body = createOperationalHolidayBodySchema.parse(req.body)
  const pool = req.app.locals.pool as pg.Pool
  res.status(201).json(ok(rowToJson(await serviceCreateOperationalHoliday(pool, body))))
}

export async function patchOperationalHoliday(req: Request, res: Response): Promise<void> {
  const id = operationalHolidayIdParamSchema.parse(req.params.id)
  const body = updateOperationalHolidayBodySchema.parse(req.body)
  const pool = req.app.locals.pool as pg.Pool
  res.json(ok(rowToJson(await serviceUpdateOperationalHoliday(pool, id, body))))
}

export async function patchOperationalHolidayActivate(req: Request, res: Response): Promise<void> {
  const id = operationalHolidayIdParamSchema.parse(req.params.id)
  const pool = req.app.locals.pool as pg.Pool
  res.json(ok(rowToJson(await serviceSetOperationalHolidayActive(pool, id, true))))
}

export async function patchOperationalHolidayDeactivate(req: Request, res: Response): Promise<void> {
  const id = operationalHolidayIdParamSchema.parse(req.params.id)
  const pool = req.app.locals.pool as pg.Pool
  res.json(ok(rowToJson(await serviceSetOperationalHolidayActive(pool, id, false))))
}
