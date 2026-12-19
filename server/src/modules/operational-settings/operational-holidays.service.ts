import type pg from 'pg'
import { AppError } from '../../shared/errors/AppError.js'
import { ErrorCodes } from '../../shared/errors/errorCodes.js'
import type {
  CreateOperationalHolidayBody,
  ListOperationalHolidaysQuery,
  UpdateOperationalHolidayBody,
} from './operational-holidays.schemas.js'
import {
  findOperationalHolidayById,
  insertOperationalHoliday,
  listOperationalHolidays,
  updateOperationalHoliday,
  type OperationalHolidayRow,
} from './operational-holidays.repository.js'

const DUPLICATE_MESSAGE = 'Já existe um feriado cadastrado nesta data.'
const NOT_FOUND_MESSAGE = 'Feriado não encontrado.'

function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && (error as { code?: string }).code === '23505')
}

export async function serviceListOperationalHolidays(
  pool: pg.Pool,
  query: ListOperationalHolidaysQuery,
): Promise<OperationalHolidayRow[]> {
  return listOperationalHolidays(pool, query)
}

export async function serviceCreateOperationalHoliday(
  pool: pg.Pool,
  body: CreateOperationalHolidayBody,
): Promise<OperationalHolidayRow> {
  try {
    return await insertOperationalHoliday(pool, {
      holidayDate: body.holidayDate,
      description: body.description,
      kind: body.kind,
      isActive: body.isActive ?? true,
    })
  } catch (e) {
    if (isUniqueViolation(e)) throw new AppError(DUPLICATE_MESSAGE, 409, ErrorCodes.CONFLICT)
    throw e
  }
}

export async function serviceUpdateOperationalHoliday(
  pool: pg.Pool,
  id: string,
  body: UpdateOperationalHolidayBody,
): Promise<OperationalHolidayRow> {
  const cur = await findOperationalHolidayById(pool, id)
  if (!cur) throw new AppError(NOT_FOUND_MESSAGE, 404, ErrorCodes.NOT_FOUND)
  try {
    const row = await updateOperationalHoliday(pool, id, body)
    if (!row) throw new AppError(NOT_FOUND_MESSAGE, 404, ErrorCodes.NOT_FOUND)
    return row
  } catch (e) {
    if (isUniqueViolation(e)) throw new AppError(DUPLICATE_MESSAGE, 409, ErrorCodes.CONFLICT)
    throw e
  }
}

export async function serviceSetOperationalHolidayActive(
  pool: pg.Pool,
  id: string,
  isActive: boolean,
): Promise<OperationalHolidayRow> {
  return serviceUpdateOperationalHoliday(pool, id, { isActive })
}
