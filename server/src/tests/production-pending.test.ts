import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import { buildPendingReport, pendingQuerySchema, type PendingSourceRow } from '../modules/production-pending/production-pending.service.js'
import { buildProductionPendingWorkbook } from '../modules/production-pending/production-pending.export.js'

const q = pendingQuerySchema.parse({})
const row: PendingSourceRow = { conveyorId: 'os1', osCode: '7764', conveyorName: 'Teste', conveyorStatus: 'EM_ANDAMENTO',
  activityId: 'a', taskId: 't', task: 'Montagem', sector: 'Setor', activity: 'Atividade', activityStatus: 'PENDING',
  plannedMinutes: 60, plannedQuantity: 2, realizedMinutes: 30, assignees: [{ id: 'c', name: 'João' }] }
describe('Pendências de produção', () => {
  it('soma saldos positivos sem compensar excedentes; exclui concluídas e dispensadas', () => {
    const r = buildPendingReport([row, { ...row, activityId: 'b', realizedMinutes: 200 },
      { ...row, activityId: 'c', activityStatus: 'COMPLETED' }, { ...row, activityId: 'd', activityStatus: 'ABORTED' },
      { ...row, activityId: 'e', activityStatus: 'REOPENED', assignees: [] }], q)
    expect(r.totals).toEqual({ count: 2, minutes: 180, unassignedMinutes: 90 })
    expect(r.people.reduce((sum, p) => sum + p.minutes, 0)).toBe(r.totals.minutes)
  })
  it('não duplica horas de múltiplos colaboradores e permite filtrar distribuição', () => {
    const multi = { ...row, assignees: [...row.assignees, { id: 'd', name: 'Edna' }] }
    expect(buildPendingReport([multi], q).totals).toEqual({ count: 1, minutes: 90, unassignedMinutes: 90 })
    expect(buildPendingReport([multi], { ...q, allocation: 'ASSIGNED' }).items).toHaveLength(0)
    expect(buildPendingReport([multi], { ...q, allocation: 'MULTIPLE' }).items).toHaveLength(1)
    expect(buildPendingReport([{ ...row, assignees: [...row.assignees, ...row.assignees] }], q).totals.unassignedMinutes).toBe(0)
  })
  it('gera as três abas e durações numéricas equivalentes ao relatório', async () => {
    const report = buildPendingReport([row], q)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(await buildProductionPendingWorkbook(report) as unknown as ExcelJS.Buffer)
    expect(workbook.worksheets.map(s => s.name)).toEqual(['Resumo Geral', 'Por Colaborador', 'Atividades Pendentes'])
    expect(workbook.getWorksheet('Resumo Geral')!.getCell('C5').value).toBeCloseTo(90 / 1440)
    expect(workbook.getWorksheet('Atividades Pendentes')!.getCell('F5').value).toBeCloseTo(90 / 1440)
  })
})
