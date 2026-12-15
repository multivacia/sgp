import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createApp } from '../app.js'
import { createLogger } from '../plugins/logger.js'
import { closePool, getPool } from '../plugins/db.js'
import {
  hasDatabaseConnectionInEnv,
  loadDotenvFiles,
  loadEnv,
} from '../config/env.js'
import { serviceCreateConveyor } from '../modules/conveyors/conveyors.service.js'
import type { PostConveyorBody } from '../modules/conveyors/conveyors.schemas.js'
import {
  serviceCreateConveyorNodeAssignee,
  serviceCreateConveyorTimeEntry,
} from '../modules/conveyors/conveyorAssignments.service.js'
import * as adminAuditRepo from '../modules/admin-audit/admin-audit.repository.js'
import { hashPassword } from '../shared/password/password.js'
import { ErrorCodes } from '../shared/errors/errorCodes.js'
import { sessionCookieForUser } from './sessionTestCookie.js'
import { ensureMariaCollaboratorSeedForIntegration } from './integrationSeedFixtures.js'
import { setConveyorProductionStatusForIntegration } from './integrationConveyorFixtures.js'

loadDotenvFiles()

const hasDb = hasDatabaseConnectionInEnv(process.env)

const COLAB_SEED = '3a5f3c72-2e75-4e0a-8f6e-6d4d086e5f1c'
const MARIA_APP_USER_ID = '44444444-4444-4444-4444-444444444444'
const MARIA_EMAIL = 'maria@exemplo.com'

const MGR_ADMIN_USER_ID = 'ae51e001-0000-4000-8000-000000000053'
const MGR_ADMIN_EMAIL = 'mgr-edit-admin@sgp-argos.local'
const ADMIN_ROLE_ID = '11111111-1111-1111-1111-111111111111'

const EDIT_ANY = 'time_entries.edit_any'
const DELETE_ANY = 'time_entries.delete_any'

function minimalConveyorBody(nome: string): PostConveyorBody {
  return {
    dados: {
      nome,
      cliente: 'C',
      veiculo: 'V',
      modeloVersao: '',
      placa: '',
      observacoes: '',
      responsavel: '',
      prazoEstimado: '',
      prioridade: 'media',
      colaboradorId: null,
    },
    originType: 'MANUAL',
    baseId: null,
    baseCode: null,
    baseName: null,
    baseVersion: null,
    options: [
      {
        titulo: 'Opção A',
        orderIndex: 1,
        sourceOrigin: 'manual',
        areas: [
          {
            titulo: 'Área 1',
            orderIndex: 1,
            sourceOrigin: 'manual',
            steps: [
              {
                titulo: 'Etapa 1',
                orderIndex: 1,
                plannedMinutes: 30,
                sourceOrigin: 'manual',
                required: true,
              },
            ],
          },
        ],
      },
    ],
  }
}

describe.skipIf(!hasDb)('correção gerencial de apontamentos (PATCH/DELETE)', () => {
  let app: ReturnType<typeof createApp>
  let pool: ReturnType<typeof getPool>
  let adminCookie: string
  let mariaCookie: string

  beforeAll(async () => {
    const env = loadEnv()
    pool = getPool(env)
    app = createApp(pool, createLogger('silent'), env)
    await ensureMariaCollaboratorSeedForIntegration(pool)

    const hash = await hashPassword('MgrEditAdmin1!')
    await pool.query(
      `INSERT INTO app_users (
          id, email, password_hash, is_active, role_id, must_change_password, password_changed_at
        ) VALUES ($1::uuid, $2, $3, true, $4::uuid, false, now())
        ON CONFLICT (id) DO UPDATE SET
          role_id = EXCLUDED.role_id,
          is_active = true,
          email = EXCLUDED.email`,
      [MGR_ADMIN_USER_ID, MGR_ADMIN_EMAIL, hash, ADMIN_ROLE_ID],
    )

    for (const code of [EDIT_ANY, DELETE_ANY]) {
      await pool.query(
        `INSERT INTO app_permissions (code, name)
         SELECT $1::varchar, $2
         WHERE NOT EXISTS (SELECT 1 FROM app_permissions WHERE code = $1::varchar)`,
        [
          code,
          code === EDIT_ANY
            ? 'Apontamentos: editar qualquer'
            : 'Apontamentos: remover qualquer',
        ],
      )
      await pool.query(
        `INSERT INTO app_role_permissions (role_id, permission_id)
         SELECT $1::uuid, p.id FROM app_permissions p
         WHERE p.code = $2
           AND NOT EXISTS (
             SELECT 1 FROM app_role_permissions rp
             WHERE rp.role_id = $1::uuid AND rp.permission_id = p.id
           )`,
        [ADMIN_ROLE_ID, code],
      )
    }

    adminCookie = await sessionCookieForUser(pool, MGR_ADMIN_USER_ID, MGR_ADMIN_EMAIL)
    mariaCookie = await sessionCookieForUser(pool, MARIA_APP_USER_ID, MARIA_EMAIL)
  })

  afterAll(async () => {
    await closePool()
  })

  async function setupStepWithMariaEntry(opts?: {
    minutes?: number
    executedQuantity?: number | null
  }): Promise<{
    conveyorId: string
    stepId: string
    entryId: string
    updatedAt: string
  }> {
    const conv = await serviceCreateConveyor(
      pool,
      minimalConveyorBody(`MgrEdit ${randomUUID().slice(0, 8)}`),
    )
    await setConveyorProductionStatusForIntegration(pool, conv.id)
    const stepR = await pool.query<{ id: string }>(
      `SELECT id FROM conveyor_nodes
       WHERE conveyor_id = $1::uuid AND node_type = 'STEP' AND deleted_at IS NULL
       ORDER BY order_index LIMIT 1`,
      [conv.id],
    )
    const stepId = stepR.rows[0]!.id
    const assignee = await serviceCreateConveyorNodeAssignee(pool, {
      conveyorId: conv.id,
      conveyorNodeId: stepId,
      collaboratorId: COLAB_SEED,
      isPrimary: true,
    })
    const created = await serviceCreateConveyorTimeEntry(pool, {
      conveyorId: conv.id,
      conveyorNodeId: stepId,
      collaboratorId: COLAB_SEED,
      conveyorNodeAssigneeId: assignee.id,
      minutes: opts?.minutes ?? 40,
      executedQuantity: opts?.executedQuantity === undefined ? 2 : opts.executedQuantity,
      entryMode: 'manual',
    })
    const row = await pool.query<{ updated_at: Date }>(
      `SELECT updated_at FROM conveyor_time_entries WHERE id = $1::uuid`,
      [created.id],
    )
    return {
      conveyorId: conv.id,
      stepId,
      entryId: created.id,
      updatedAt: row.rows[0]!.updated_at.toISOString(),
    }
  }

  function entryPath(conveyorId: string, stepId: string, entryId: string) {
    return `/api/v1/conveyors/${conveyorId}/steps/${stepId}/time-entries/${entryId}`
  }

  async function entryRow(entryId: string) {
    const r = await pool.query<{
      minutes: number
      executed_quantity: number | null
      deleted_at: Date | null
    }>(
      `SELECT minutes, executed_quantity, deleted_at
       FROM conveyor_time_entries WHERE id = $1::uuid`,
      [entryId],
    )
    return r.rows[0]!
  }

  async function latestAudit(eventType: string, timeEntryId: string) {
    const r = await pool.query<{
      event_type: string
      metadata_json: Record<string, unknown> | null
    }>(
      `SELECT event_type, metadata_json
       FROM admin_audit_events
       WHERE event_type = $1
         AND metadata_json->>'time_entry_id' = $2
       ORDER BY occurred_at DESC
       LIMIT 1`,
      [eventType, timeEntryId],
    )
    return r.rows[0] ?? null
  }

  it('1) edição só quantidade', async () => {
    const ctx = await setupStepWithMariaEntry({ executedQuantity: 3 })
    const res = await request(app)
      .patch(entryPath(ctx.conveyorId, ctx.stepId, ctx.entryId))
      .set('Cookie', adminCookie)
      .send({
        expectedUpdatedAt: ctx.updatedAt,
        reason: 'Ajuste de quantidade executada',
        executedQuantity: 5,
      })
    expect(res.status).toBe(200)
    expect(res.body.data.executedQuantity).toBe(5)
    const row = await entryRow(ctx.entryId)
    expect(row.executed_quantity).toBe(5)
    expect(row.minutes).toBe(40)
    const audit = await latestAudit('time_entry_edited_by_manager', ctx.entryId)
    expect(audit?.metadata_json).toMatchObject({
      field: 'executed_quantity',
      previous_value: 3,
      new_value: 5,
    })
  })

  it('2) qty 0', async () => {
    const ctx = await setupStepWithMariaEntry({ executedQuantity: 2 })
    const res = await request(app)
      .patch(entryPath(ctx.conveyorId, ctx.stepId, ctx.entryId))
      .set('Cookie', adminCookie)
      .send({
        expectedUpdatedAt: ctx.updatedAt,
        reason: 'Zerar quantidade',
        executedQuantity: 0,
      })
    expect(res.status).toBe(200)
    expect(res.body.data.executedQuantity).toBe(0)
    const row = await entryRow(ctx.entryId)
    expect(row.executed_quantity).toBe(0)
  })

  it('3) qty null', async () => {
    const ctx = await setupStepWithMariaEntry({ executedQuantity: 4 })
    const res = await request(app)
      .patch(entryPath(ctx.conveyorId, ctx.stepId, ctx.entryId))
      .set('Cookie', adminCookie)
      .send({
        expectedUpdatedAt: ctx.updatedAt,
        reason: 'Limpar quantidade',
        executedQuantity: null,
      })
    expect(res.status).toBe(200)
    expect(res.body.data.executedQuantity).toBeNull()
    const row = await entryRow(ctx.entryId)
    expect(row.executed_quantity).toBeNull()
    const audit = await latestAudit('time_entry_edited_by_manager', ctx.entryId)
    expect(audit?.metadata_json).toMatchObject({
      field: 'executed_quantity',
      previous_value: 4,
      new_value: null,
    })
  })

  it('4) edição minutos', async () => {
    const ctx = await setupStepWithMariaEntry({ minutes: 25 })
    const res = await request(app)
      .patch(entryPath(ctx.conveyorId, ctx.stepId, ctx.entryId))
      .set('Cookie', adminCookie)
      .send({
        expectedUpdatedAt: ctx.updatedAt,
        reason: 'Corrigir minutos',
        minutes: 55,
      })
    expect(res.status).toBe(200)
    expect(res.body.data.minutes).toBe(55)
    const row = await entryRow(ctx.entryId)
    expect(row.minutes).toBe(55)
    const audit = await latestAudit('time_entry_edited_by_manager', ctx.entryId)
    expect(audit?.metadata_json).toMatchObject({
      field: 'minutes',
      previous_value: 25,
      new_value: 55,
    })
  })

  it('5) conflito 409', async () => {
    const ctx = await setupStepWithMariaEntry()
    const stale = new Date(Date.parse(ctx.updatedAt) - 60_000).toISOString()
    const res = await request(app)
      .patch(entryPath(ctx.conveyorId, ctx.stepId, ctx.entryId))
      .set('Cookie', adminCookie)
      .send({
        expectedUpdatedAt: stale,
        reason: 'Deve conflitar',
        minutes: 99,
      })
    expect(res.status).toBe(409)
    expect(res.body.error?.code).toBe(ErrorCodes.CONFLICT)
    const row = await entryRow(ctx.entryId)
    expect(row.minutes).toBe(40)
  })

  it('6) sem permissão 403', async () => {
    const ctx = await setupStepWithMariaEntry()
    const res = await request(app)
      .patch(entryPath(ctx.conveyorId, ctx.stepId, ctx.entryId))
      .set('Cookie', mariaCookie)
      .send({
        expectedUpdatedAt: ctx.updatedAt,
        reason: 'Sem permissão',
        minutes: 10,
      })
    expect(res.status).toBe(403)
    expect(res.body.error?.code).toBe(ErrorCodes.FORBIDDEN)
    const row = await entryRow(ctx.entryId)
    expect(row.minutes).toBe(40)
  })

  it('7) remoção própria', async () => {
    const ctx = await setupStepWithMariaEntry()
    const res = await request(app)
      .delete(entryPath(ctx.conveyorId, ctx.stepId, ctx.entryId))
      .set('Cookie', mariaCookie)
    expect(res.status).toBe(200)
    expect(res.body.data.deleted).toBe(true)
    const row = await entryRow(ctx.entryId)
    expect(row.deleted_at).not.toBeNull()
    const audit = await latestAudit('time_entry_deleted_by_manager', ctx.entryId)
    expect(audit).toBeNull()
  })

  it('8) remoção gerencial com motivo', async () => {
    const ctx = await setupStepWithMariaEntry()
    const res = await request(app)
      .delete(entryPath(ctx.conveyorId, ctx.stepId, ctx.entryId))
      .set('Cookie', adminCookie)
      .send({ reason: 'Remoção gerencial validada' })
    expect(res.status).toBe(200)
    expect(res.body.data.deleted).toBe(true)
    const row = await entryRow(ctx.entryId)
    expect(row.deleted_at).not.toBeNull()
    const audit = await latestAudit('time_entry_deleted_by_manager', ctx.entryId)
    expect(audit?.metadata_json).toMatchObject({
      time_entry_id: ctx.entryId,
      reason: 'Remoção gerencial validada',
    })
  })

  it('remoção na gestão exige permissão, justificativa e versão atual', async () => {
    const ctx = await setupStepWithMariaEntry()
    const path = `/api/v1/manager-time-entries/conveyor/${ctx.conveyorId}/${ctx.stepId}/${ctx.entryId}`
    const body = { expectedUpdatedAt: ctx.updatedAt, reason: 'Duplicidade' }
    expect((await request(app).delete(path).set('Cookie', mariaCookie).send(body)).status).toBe(403)
    expect((await request(app).delete(path).set('Cookie', adminCookie).send({ ...body, reason: '   ' })).status).toBe(422)
    const stale = new Date(Date.parse(ctx.updatedAt) - 60000).toISOString()
    expect((await request(app).delete(path).set('Cookie', adminCookie).send({ ...body, expectedUpdatedAt: stale })).status).toBe(409)
    expect((await entryRow(ctx.entryId)).deleted_at).toBeNull()
    expect((await request(app).delete(path).set('Cookie', adminCookie).send(body)).status).toBe(200)
    expect((await entryRow(ctx.entryId)).deleted_at).not.toBeNull()
    expect((await latestAudit('time_entry_deleted_by_manager', ctx.entryId))?.metadata_json).toMatchObject({ reason: body.reason })
  })

  it('atividade concluída exige decisão e permite manter ou reabrir atomicamente', async () => {
    for (const activityAction of ['KEEP_COMPLETED', 'REOPEN'] as const) {
      const ctx = await setupStepWithMariaEntry()
      const completed = await pool.query<{ operational_completed_at: Date }>(
        `UPDATE conveyor_nodes SET operational_status = 'COMPLETED', operational_completed_at = now(), operational_completed_by = $2
         WHERE id = $1 RETURNING operational_completed_at`, [ctx.stepId, MGR_ADMIN_USER_ID],
      )
      const expectedCompletedAt = completed.rows[0]!.operational_completed_at.toISOString()
      const path = `/api/v1/manager-time-entries/conveyor/${ctx.conveyorId}/${ctx.stepId}/${ctx.entryId}`
      const body = { expectedUpdatedAt: ctx.updatedAt, reason: 'Lançamento incorreto' }
      const readStatus = async () => (await pool.query<{ operational_status: string; operational_completed_at: Date | null }>(
        'SELECT operational_status, operational_completed_at FROM conveyor_nodes WHERE id = $1', [ctx.stepId],
      )).rows[0]!
      expect((await request(app).delete(path).set('Cookie', adminCookie).send(body)).status).toBe(409)
      expect((await request(app).delete(path).set('Cookie', adminCookie).send({ ...body, activityAction, expectedCompletedAt: '2000-01-01T00:00:00.000Z' })).status).toBe(409)
      expect((await entryRow(ctx.entryId)).deleted_at).toBeNull()
      const decision = { ...body, activityAction, expectedCompletedAt }
      if (activityAction === 'REOPEN') {
        const spy = vi.spyOn(adminAuditRepo, 'insertAdminAuditEvent').mockRejectedValueOnce(new Error('falha forçada de auditoria'))
        try {
          expect((await request(app).delete(path).set('Cookie', adminCookie).send(decision)).status).toBeGreaterThanOrEqual(500)
        } finally {
          spy.mockRestore()
        }
        expect((await readStatus()).operational_status).toBe('COMPLETED')
        expect((await entryRow(ctx.entryId)).deleted_at).toBeNull()
      }
      const res = await request(app).delete(path).set('Cookie', adminCookie).send(decision)
      expect(res.status).toBe(200)
      expect(res.body.data.activityReopened).toBe(activityAction === 'REOPEN')
      expect((await entryRow(ctx.entryId)).deleted_at).not.toBeNull()
      const status = await readStatus()
      expect(status.operational_status).toBe(activityAction === 'REOPEN' ? 'REOPENED' : 'COMPLETED')
      const events = await pool.query<{ metadata_json: Record<string, unknown> }>(
        "SELECT metadata_json FROM conveyor_operational_events WHERE node_id = $1 AND event_type = 'CONVEYOR_STEP_REOPENED'", [ctx.stepId],
      )
      if (activityAction === 'REOPEN') {
        expect(status.operational_completed_at).toBeNull()
        expect(events.rows).toHaveLength(1)
        expect(events.rows[0]?.metadata_json).toMatchObject({ removedTimeEntryId: ctx.entryId, note: body.reason, realizedMinutes: 0 })
      } else {
        expect(status.operational_completed_at).not.toBeNull()
        expect(events.rows).toHaveLength(0)
      }
    }
  })

  it('remoção extraesteira exige justificativa, permissão e versão, e é transacional', async () => {
    const descriptionId = randomUUID()
    const description = 'Teste remoção ' + descriptionId
    await pool.query(
      'INSERT INTO operational_extra_time_entry_descriptions (id, description, normalized_description, is_active) VALUES ($1, $2, $3, true)',
      [descriptionId, description, description.toLowerCase()],
    )
    const entry = await pool.query<{ id: string; updated_at: Date }>(
      `INSERT INTO operational_extra_time_entries (collaborator_id, created_by_user_id, description_id, entry_date, minutes)
       VALUES ($1, $2, $3, '2026-12-01', 40) RETURNING id, updated_at`,
      [COLAB_SEED, MGR_ADMIN_USER_ID, descriptionId],
    )
    const row = entry.rows[0]!
    const path = `/api/v1/manager-time-entries/extra/${row.id}`
    const body = { expectedUpdatedAt: row.updated_at.toISOString(), reason: 'Lançamento duplicado' }
    const read = async () => (await pool.query<{ deleted_at: Date | null; minutes: number }>(
      'SELECT deleted_at, minutes FROM operational_extra_time_entries WHERE id = $1', [row.id],
    )).rows[0]!
    try {
      expect((await request(app).delete(path).set('Cookie', mariaCookie).send(body)).status).toBe(403)
      expect((await request(app).delete(path).set('Cookie', adminCookie).send({ ...body, reason: ' ' })).status).toBe(422)
      expect((await request(app).delete(path).set('Cookie', adminCookie).send({ ...body, expectedUpdatedAt: '2000-01-01T00:00:00.000Z' })).status).toBe(409)
      const spy = vi.spyOn(adminAuditRepo, 'insertAdminAuditEvent').mockRejectedValueOnce(new Error('falha forçada de auditoria'))
      try {
        expect((await request(app).delete(path).set('Cookie', adminCookie).send(body)).status).toBeGreaterThanOrEqual(500)
      } finally {
        spy.mockRestore()
      }
      expect((await read()).deleted_at).toBeNull()
      expect((await request(app).delete(path).set('Cookie', adminCookie).send(body)).status).toBe(200)
      expect((await read()).deleted_at).not.toBeNull()
      expect((await read()).minutes).toBe(40)
      expect((await latestAudit('time_entry_deleted_by_manager', row.id))?.metadata_json).toMatchObject({
        entry_kind: 'EXTRA', reason: body.reason, previous_value: 40,
      })
      expect((await request(app).delete(path).set('Cookie', adminCookie).send(body)).status).toBe(404)
    } finally {
      await pool.query("DELETE FROM admin_audit_events WHERE metadata_json->>'time_entry_id' = $1", [row.id])
      await pool.query('DELETE FROM operational_extra_time_entries WHERE id = $1', [row.id])
      await pool.query('DELETE FROM operational_extra_time_entry_descriptions WHERE id = $1', [descriptionId])
    }
  })

  it('9) falha auditoria → rollback', async () => {
    const ctx = await setupStepWithMariaEntry({ minutes: 33, executedQuantity: 1 })
    const spy = vi
      .spyOn(adminAuditRepo, 'insertAdminAuditEvent')
      .mockRejectedValueOnce(new Error('falha forçada de auditoria'))
    try {
      const res = await request(app)
        .patch(entryPath(ctx.conveyorId, ctx.stepId, ctx.entryId))
        .set('Cookie', adminCookie)
        .send({
          expectedUpdatedAt: ctx.updatedAt,
          reason: 'Não deve persistir',
          minutes: 77,
        })
      expect(res.status).toBeGreaterThanOrEqual(500)
      const row = await entryRow(ctx.entryId)
      expect(row.minutes).toBe(33)
      expect(row.executed_quantity).toBe(1)
      expect(row.deleted_at).toBeNull()
      const audit = await latestAudit('time_entry_edited_by_manager', ctx.entryId)
      expect(audit).toBeNull()
    } finally {
      spy.mockRestore()
    }
  })
})
