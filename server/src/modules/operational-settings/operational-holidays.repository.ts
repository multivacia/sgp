import type pg from 'pg'

export type OperationalHolidayKind = 'NACIONAL' | 'ESTADUAL' | 'MUNICIPAL' | 'FACULTATIVO'

export type OperationalHolidayRow = {
  id: string
  holiday_date: string
  description: string
  kind: OperationalHolidayKind
  is_active: boolean
  created_at: Date
  updated_at: Date
}

const SELECT_COLS = `id::text AS id,
       to_char(holiday_date, 'YYYY-MM-DD') AS holiday_date,
       description,
       kind,
       is_active,
       created_at,
       updated_at`

export async function listOperationalHolidays(
  pool: pg.Pool,
  input: { year?: number; status: 'active' | 'inactive' | 'all' },
): Promise<OperationalHolidayRow[]> {
  const where: string[] = ['1=1']
  const vals: unknown[] = []
  if (input.year !== undefined) {
    vals.push(input.year)
    where.push(`EXTRACT(YEAR FROM holiday_date) = $${vals.length}`)
  }
  if (input.status === 'active') where.push('is_active = TRUE')
  if (input.status === 'inactive') where.push('is_active = FALSE')
  const r = await pool.query<OperationalHolidayRow>(
    `SELECT ${SELECT_COLS}
     FROM operational_holidays
     WHERE ${where.join(' AND ')}
     ORDER BY holiday_date ASC`,
    vals,
  )
  return r.rows
}

/** Datas (YYYY-MM-DD) dos feriados ativos a partir de `fromIsoDate` — base dos dias úteis. */
export async function listActiveHolidayDatesFrom(
  pool: pg.Pool | pg.PoolClient,
  fromIsoDate: string,
): Promise<Set<string>> {
  const r = await pool.query<{ d: string }>(
    `SELECT to_char(holiday_date, 'YYYY-MM-DD') AS d
     FROM operational_holidays
     WHERE is_active = TRUE
       AND holiday_date >= $1::date`,
    [fromIsoDate],
  )
  return new Set(r.rows.map((row) => row.d))
}

export async function findOperationalHolidayById(
  pool: pg.Pool,
  id: string,
): Promise<OperationalHolidayRow | null> {
  const r = await pool.query<OperationalHolidayRow>(
    `SELECT ${SELECT_COLS} FROM operational_holidays WHERE id = $1::uuid`,
    [id],
  )
  return r.rows[0] ?? null
}

export async function insertOperationalHoliday(
  pool: pg.Pool,
  input: { holidayDate: string; description: string; kind: OperationalHolidayKind; isActive: boolean },
): Promise<OperationalHolidayRow> {
  const r = await pool.query<OperationalHolidayRow>(
    `INSERT INTO operational_holidays (holiday_date, description, kind, is_active)
     VALUES ($1::date, $2, $3, $4)
     RETURNING ${SELECT_COLS}`,
    [input.holidayDate, input.description, input.kind, input.isActive],
  )
  const row = r.rows[0]
  if (!row) throw new Error('insert operational holiday failed')
  return row
}

export async function updateOperationalHoliday(
  pool: pg.Pool,
  id: string,
  patch: {
    holidayDate?: string
    description?: string
    kind?: OperationalHolidayKind
    isActive?: boolean
  },
): Promise<OperationalHolidayRow | null> {
  const sets: string[] = ['updated_at = now()']
  const vals: unknown[] = []
  if (patch.holidayDate !== undefined) {
    vals.push(patch.holidayDate)
    sets.push(`holiday_date = $${vals.length}::date`)
  }
  if (patch.description !== undefined) {
    vals.push(patch.description)
    sets.push(`description = $${vals.length}`)
  }
  if (patch.kind !== undefined) {
    vals.push(patch.kind)
    sets.push(`kind = $${vals.length}`)
  }
  if (patch.isActive !== undefined) {
    vals.push(patch.isActive)
    sets.push(`is_active = $${vals.length}`)
  }
  vals.push(id)
  const r = await pool.query<OperationalHolidayRow>(
    `UPDATE operational_holidays
     SET ${sets.join(', ')}
     WHERE id = $${vals.length}::uuid
     RETURNING ${SELECT_COLS}`,
    vals,
  )
  return r.rows[0] ?? null
}
