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
    await workbook.xlsx.load(await buildProductionPendingWorkbook(report) as unknown as ArrayBuffer)
    expect(workbook.worksheets.map(s => s.name)).toEqual(['Resumo Geral', 'Por Colaborador', 'Atividades Pendentes'])
    expect(workbook.getWorksheet('Resumo Geral')!.getCell('C5').result).toBeCloseTo(90 / 1440)
    expect(workbook.getWorksheet('Atividades Pendentes')!.getCell('F5').value).toBeCloseTo(90 / 1440)
  })
})

describe('Modelo Bravo de exportação', () => {
  it('reproduz seis colunas, fórmulas, larguras, estilos, tabela e lista de colaboradores', async () => {
    const report = buildPendingReport([row, { ...row, activityId: 'b', assignees: [] }], q)
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(await buildProductionPendingWorkbook(report, ['João', 'Edna']) as unknown as ArrayBuffer)
    const summary = wb.getWorksheet('Resumo Geral')!
    const people = wb.getWorksheet('Por Colaborador')!
    const detail = wb.getWorksheet('Atividades Pendentes')!
    expect(detail.getRow(4).values).toEqual([, 'OS', 'Tarefa', 'Setor', 'Atividade pendente', 'Colaborador', 'Horas faltantes'])
    expect(detail.columnCount).toBe(6)
    expect(detail.getCell('A5').value).toBe('OS 7764')
    expect(detail.getColumn(4).width).toBe(65)
    expect(detail.getCell('F5').numFmt).toBe('[h]:mm')
    expect(detail.getCell('E5').dataValidation.formulae).toEqual(['ColaboradoresPendencias'])
    expect(detail.getTable('Pendencias')).toBeTruthy()
    expect(summary.getCell('A1').value).toBe('BRAVO | Resumo geral de produção')
    expect(summary.getCell('A4').fill).toMatchObject({ fgColor: { argb: 'FF263746' } })
    expect(summary.getCell('C5').formula).toContain('SUMIF')
    expect(summary.getCell('C5').result).toBeCloseTo(180 / 1440)
    expect(summary.getCell('D5').result).toBeCloseTo(90 / 1440)
    expect(summary.getCell('A6').fill).toMatchObject({ fgColor: { argb: 'FFDCE8ED' } })
    expect(people.getCell('A5').value).toBe('Edna')
    expect(people.getCell('D5').result).toBe(0)
    expect(people.getCell('D8').result).toBeCloseTo(180 / 1440)
    expect(detail.views[0]).toMatchObject({ state: 'frozen', ySplit: 4 })
  })
  it('exporta sem pendências sem criar atividades fictícias', async () => {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(await buildProductionPendingWorkbook(buildPendingReport([], q), ['Edna']) as unknown as ArrayBuffer)
    expect(wb.getWorksheet('Atividades Pendentes')!.rowCount).toBe(4)
    expect(wb.getWorksheet('Resumo Geral')!.getCell('B5').value).toBe(0)
  })
})
