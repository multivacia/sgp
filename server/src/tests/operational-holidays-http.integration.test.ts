/**
 * HTTP (Supertest) — feriados da fábrica (feriados-dias-uteis).
 *
 * - `GET/POST /api/v1/admin/operational-settings/holidays`
 * - `PATCH /api/v1/admin/operational-settings/holidays/:id[/activate|/deactivate]`
 *
 * Sem DB: describe é skip explícito. Com DB e sem migration 0056: `beforeAll` falha (fail-fast).
 * Usa datas de 2099 para não colidir com a carga inicial nem com dados reais.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../app.js'
import { createLogger } from '../plugins/logger.js'
import { closePool, getPool } from '../plugins/db.js'
import { hasDatabaseConnectionInEnv, loadDotenvFiles, loadEnv } from '../config/env.js'
import { hashPassword } from '../shared/password/password.js'
import { sessionCookieForUser } from './sessionTestCookie.js'
import { ensureMariaCollaboratorSeedForIntegration } from './integrationSeedFixtures.js'
import { listActiveHolidayDatesFrom } from '../modules/operational-settings/operational-holidays.repository.js'

loadDotenvFiles()
const hasDb = hasDatabaseConnectionInEnv(process.env)

const GOV_ADMIN_USER_ID = '55555555-5555-5555-5555-555555555555'
const GOV_ADMIN_EMAIL = 'gov-collab-test@sgp-argos.local'
const ADMIN_ROLE_ID = '11111111-1111-1111-1111-111111111111'
const MARIA_APP_USER_ID = '44444444-4444-4444-4444-444444444444'
const MARIA_EMAIL = 'maria@exemplo.com'

const BASE = '/api/v1/admin/operational-settings/holidays'

describe.skipIf(!hasDb)('feriados da fábrica — HTTP', () => {
  let app: ReturnType<typeof createApp>
  let pool: ReturnType<typeof getPool>
  let adminCookie = ''
  let mariaCookie = ''

  beforeAll(async () => {
    const env = loadEnv()
    pool = getPool(env)
    app = createApp(pool, createLogger('silent'), env)
    const probe = await pool.query<{ ok: boolean }>(
      `SELECT to_regclass('public.operational_holidays') IS NOT NULL AS ok`,
    )
    if (!probe.rows[0]?.ok) {
      throw new Error('Fail-fast: migration 0056 ausente (tabela operational_holidays).')
    }
    await ensureMariaCollaboratorSeedForIntegration(pool)
    const hash = await hashPassword('CollabGovTest1!')
    await pool.query(
      `INSERT INTO app_users (id, email, password_hash, is_active, role_id, must_change_password, password_changed_at)
       VALUES ($1::uuid, $2, $3, true, $4::uuid, false, now())
       ON CONFLICT (id) DO UPDATE SET role_id = EXCLUDED.role_id, is_active = true, email = EXCLUDED.email`,
      [GOV_ADMIN_USER_ID, GOV_ADMIN_EMAIL, hash, ADMIN_ROLE_ID],
    )
    await pool.query(`DELETE FROM operational_holidays WHERE holiday_date >= '2099-01-01'`)
    adminCookie = await sessionCookieForUser(pool, GOV_ADMIN_USER_ID, GOV_ADMIN_EMAIL)
    mariaCookie = await sessionCookieForUser(pool, MARIA_APP_USER_ID, MARIA_EMAIL)
  })

  afterAll(async () => {
    if (pool) await pool.query(`DELETE FROM operational_holidays WHERE holiday_date >= '2099-01-01'`)
    await closePool()
  })

  it('lista a carga inicial de Indaiatuba (facultativos inativos)', async () => {
    const res = await request(app).get(`${BASE}?year=2027`).set('Cookie', adminCookie)
    expect(res.status).toBe(200)
    const byDate = Object.fromEntries(
      (res.body.data as Array<{ holidayDate: string; kind: string; isActive: boolean }>).map((h) => [
        h.holidayDate,
        h,
      ]),
    )
    expect(byDate['2027-02-02']).toMatchObject({ kind: 'MUNICIPAL', isActive: true })
    expect(byDate['2027-12-09']).toMatchObject({ kind: 'MUNICIPAL', isActive: true })
    expect(byDate['2027-07-09']).toMatchObject({ kind: 'ESTADUAL', isActive: true })
    expect(byDate['2027-02-08']).toMatchObject({ kind: 'FACULTATIVO' })
  })

  it('cria, impede data duplicada, edita, desativa e reativa', async () => {
    const created = await request(app)
      .post(BASE)
      .set('Cookie', adminCookie)
      .send({ holidayDate: '2099-03-10', description: 'Feriado de teste', kind: 'MUNICIPAL' })
    expect(created.status).toBe(201)
    const id = created.body.data.id as string
    expect(created.body.data).toMatchObject({ holidayDate: '2099-03-10', isActive: true })
    expect((await listActiveHolidayDatesFrom(pool, '2099-01-01')).has('2099-03-10')).toBe(true)

    const dup = await request(app)
      .post(BASE)
      .set('Cookie', adminCookie)
      .send({ holidayDate: '2099-03-10', description: 'Outro', kind: 'NACIONAL' })
    expect(dup.status).toBe(409)

    const edited = await request(app)
      .patch(`${BASE}/${id}`)
      .set('Cookie', adminCookie)
      .send({ description: 'Feriado editado', holidayDate: '2099-03-11' })
    expect(edited.status).toBe(200)
    expect(edited.body.data).toMatchObject({ holidayDate: '2099-03-11', description: 'Feriado editado' })

    const off = await request(app).patch(`${BASE}/${id}/deactivate`).set('Cookie', adminCookie)
    expect(off.body.data.isActive).toBe(false)
    expect((await listActiveHolidayDatesFrom(pool, '2099-01-01')).has('2099-03-11')).toBe(false)

    const on = await request(app).patch(`${BASE}/${id}/activate`).set('Cookie', adminCookie)
    expect(on.body.data.isActive).toBe(true)
  })

  it('valida entrada e exige permissão de configuração operacional', async () => {
    const bad = await request(app)
      .post(BASE)
      .set('Cookie', adminCookie)
      .send({ holidayDate: '2099-02-30', description: 'X', kind: 'MUNICIPAL' })
    expect(bad.status).toBe(422)

    const forbidden = await request(app).get(BASE).set('Cookie', mariaCookie)
    expect(forbidden.status).toBe(403)
  })
})
