import { describe, expect, it } from 'vitest'
import { managerExtraTimeEntryPatchSchema, managerTimeEntriesQuerySchema, managerTimeEntryDeleteSchema, managerConveyorTimeEntryDeleteSchema } from '../modules/manager-time-entries/manager-time-entries.schemas.js'
import { buildSanitizedMetadata } from '../modules/admin-audit/admin-audit.metadata.js'

const id = '3a5f3c72-2e75-4e0a-8f6e-6d4d086e5f1c'
const query = { collaboratorId: id, from: '2026-12-01', to: '2026-12-10' }
const patch = { expectedUpdatedAt: '2026-12-10T12:00:00.000Z', minutes: 40, reason: 'Correção de duração' }

describe('Gestão de apontamentos', () => {
  it('exige colaborador e datas civis válidas, em ordem', () => {
    expect(managerTimeEntriesQuerySchema.parse(query)).toMatchObject({ os: '', offset: 0 })
    expect(managerTimeEntriesQuerySchema.safeParse({ ...query, collaboratorId: '' }).success).toBe(false)
    expect(managerTimeEntriesQuerySchema.safeParse({ ...query, from: '2026-02-30' }).success).toBe(false)
    expect(managerTimeEntriesQuerySchema.safeParse({ ...query, to: '2026-11-30' }).success).toBe(false)
  })
  it('aceita filtro textual de OS e paginação', () => {
    expect(managerTimeEntriesQuerySchema.parse({ ...query, os: ' OS-123 ', offset: '100' })).toMatchObject({ os: 'OS-123', offset: 100 })
  })
  it('exige motivo, versão e minutos positivos, sem permitir trocar outros campos de extraesteira', () => {
    expect(managerExtraTimeEntryPatchSchema.safeParse(patch).success).toBe(true)
    expect(managerExtraTimeEntryPatchSchema.safeParse({ ...patch, reason: '  ' }).success).toBe(false)
    expect(managerExtraTimeEntryPatchSchema.safeParse({ ...patch, minutes: 0 }).success).toBe(false)
    expect(managerExtraTimeEntryPatchSchema.safeParse({ ...patch, expectedUpdatedAt: 'invalid' }).success).toBe(false)
    expect(managerExtraTimeEntryPatchSchema.safeParse({ ...patch, collaboratorId: id }).success).toBe(false)
  })
  it('preserva identificação, motivo e valores anterior e novo na auditoria de extraesteira', () => {
    const metadata = { entry_kind: 'EXTRA', time_entry_id: id, target_collaborator_id: id, reason: patch.reason, field: 'minutes', previous_value: 30, new_value: 40 }
    expect(buildSanitizedMetadata('time_entry_edited_by_manager', metadata)).toEqual(metadata)
    expect(() => buildSanitizedMetadata('time_entry_edited_by_manager', { ...metadata, entry_kind: 'INVALID' })).toThrow()
  })
})

describe('Remoção gerencial', () => {
  it('exige justificativa não vazia e versão do registro', () => {
    const valid = { expectedUpdatedAt: patch.expectedUpdatedAt, reason: 'Duplicidade' }
    expect(managerTimeEntryDeleteSchema.parse({ ...valid, reason: ' Duplicidade ' })).toEqual(valid)
    expect(managerTimeEntryDeleteSchema.safeParse({ ...valid, reason: '   ' }).success).toBe(false)
    expect(managerTimeEntryDeleteSchema.safeParse({ expectedUpdatedAt: valid.expectedUpdatedAt }).success).toBe(false)
    expect(managerTimeEntryDeleteSchema.safeParse({ reason: valid.reason }).success).toBe(false)
    expect(managerTimeEntryDeleteSchema.safeParse({ ...valid, reason: 'a'.repeat(4001) }).success).toBe(false)
  })
  it('preserva a justificativa e a identificação do extraesteira removido na auditoria', () => {
    const metadata = { entry_kind: 'EXTRA', time_entry_id: id, target_collaborator_id: id, reason: 'Duplicidade', previous_value: 40 }
    expect(buildSanitizedMetadata('time_entry_deleted_by_manager', metadata)).toEqual(metadata)
  })
})

describe('Remoção com decisão sobre atividade concluída', () => {
  const body = { expectedUpdatedAt: patch.expectedUpdatedAt, reason: 'Duplicidade' }
  it('aceita as duas decisões apenas com a conclusão consultada', () => {
    for (const activityAction of ['KEEP_COMPLETED', 'REOPEN']) {
      expect(managerConveyorTimeEntryDeleteSchema.safeParse({ ...body, activityAction, expectedCompletedAt: patch.expectedUpdatedAt }).success).toBe(true)
      expect(managerConveyorTimeEntryDeleteSchema.safeParse({ ...body, activityAction }).success).toBe(false)
    }
    expect(managerConveyorTimeEntryDeleteSchema.safeParse({ ...body, activityAction: 'INVALID' }).success).toBe(false)
    expect(managerTimeEntryDeleteSchema.safeParse({ ...body, activityAction: 'REOPEN', expectedCompletedAt: patch.expectedUpdatedAt }).success).toBe(false)
  })
})
