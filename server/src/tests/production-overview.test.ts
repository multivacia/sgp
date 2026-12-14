import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import { productionOverviewQuerySchema, overviewScopeFilters } from '../modules/conveyor-progress/production-overview.service.js'
import { buildProductionOverviewWorkbook } from '../modules/conveyor-progress/production-overview.export.js'
import { buildPendingReport, pendingQuerySchema } from '../modules/production-pending/production-pending.service.js'
import { buildProgressTree } from '../modules/conveyor-progress/conveyor-progress.service.js'
import { consolidateWeightedTimeEfficiency } from '../shared/conveyorProgressMetrics.js'

describe('visão consolidada de produção', () => {
  it('mantém prazo previsto e apontamentos como recortes independentes', () => {
    const q = productionOverviewQuerySchema.parse({ plannedStartFrom:'2026-12-01', plannedEndTo:'2026-12-31', timeEntryFrom:'2026-12-14T00:00:00-03:00', operationalStatus:'PRODUCTION' })
    expect(overviewScopeFilters(q)).toEqual({ search:undefined, plannedStartFrom:'2026-12-01', plannedEndTo:'2026-12-31', operationalStatuses:['A_INICIAR','EM_ANDAMENTO'] })
    expect(productionOverviewQuerySchema.safeParse({plannedStartFrom:'2026-12-31',plannedEndTo:'2026-12-01'}).success).toBe(false)
    expect(productionOverviewQuerySchema.safeParse({plannedStartFrom:'2026-02-30'}).success).toBe(false)
  })
  it('preserva horas acumuladas, categorias de distribuição e cinco abas', async () => {
    const q = productionOverviewQuerySchema.parse({timeEntryFrom:'2026-12-14T00:00:00-03:00'})
    const pending = buildPendingReport([{ conveyorId:'c',osCode:'001',conveyorName:'Teste',conveyorStatus:'EM_ANDAMENTO',activityId:'a',taskId:'t',task:'T',sector:'S',activity:'A',activityStatus:'PENDING',plannedMinutes:120,plannedQuantity:1,realizedMinutes:90,assignees:[{id:'p',name:'Pessoa'},{id:'p2',name:'Pessoa 2'}]}], pendingQuerySchema.parse({}), 'p')
    expect(pending.totals).toEqual({count:1,minutes:30,unassignedMinutes:30})
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(await buildProductionOverviewWorkbook({generatedAt:'2026-12-14T15:00:00Z', progress:{items:buildProgressTree([{id:'c',code:'001',name:'Teste',operational_status:'EM_ANDAMENTO',planned_start_date:'2026-12-07',planned_end_date:'2026-12-15'}],[],[],[]),summary:{timeEfficiency:consolidateWeightedTimeEfficiency([])}},pending:{...pending,activeCollaborators:[]}},q) as unknown as ArrayBuffer)
    expect(wb.worksheets.map(s=>s.name)).toEqual(['Resumo Geral','Por Colaborador','Atividades Pendentes','Evolução das Esteiras','Apontamentos'])
    expect(wb.getWorksheet('Atividades Pendentes')!.getCell('F5').value).toBe(30/1440)
    expect(wb.getWorksheet('Apontamentos')!.getCell('A3').value).toContain('14/12/2026')
    const evolution = wb.getWorksheet('Evolução das Esteiras')!
    expect(evolution.getCell('H4').value).toBe('Início previsto')
    expect(evolution.getCell('I4').value).toBe('Fim previsto')
    expect(evolution.getCell('H5').value).toEqual(new Date('2026-12-07T00:00:00Z'))
    expect(evolution.getCell('I5').value).toEqual(new Date('2026-12-15T00:00:00Z'))
    expect(evolution.getCell('H5').numFmt).toBe('dd/mm/yyyy')
  })
})
