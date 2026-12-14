import { buildProductionPendingWorkbook } from '../production-pending/production-pending.export.js'
import { conveyorOperationalStatusLabel, isConveyorOperationalStatusDb } from '../conveyors/conveyorOperationalStatus.js'
import { operationalDateOf } from '../../shared/operationalWorkDate.js'
import type { ProductionOverviewQuery, serviceProductionOverview } from './production-overview.service.js'

type Overview = Awaited<ReturnType<typeof serviceProductionOverview>>
const hours = (minutes: number) => minutes / 1440
const dateBr = (date?: string) => date ? date.slice(0, 10).split('-').reverse().join('/') : 'Sem limite'
const entryDateBr = (value: string) => dateBr(operationalDateOf(new Date(value)))
const statusLabel = (s: string) => isConveyorOperationalStatusDb(s) ? conveyorOperationalStatusLabel(s) : s
const allocationLabel = { ALL: 'Todas', ASSIGNED: 'Colaborador único', UNASSIGNED: 'Sem colaborador', MULTIPLE: 'Múltiplos' } as const

export async function buildProductionOverviewWorkbook(report: Overview, q: ProductionOverviewQuery): Promise<Buffer> {
  const person = report.pending.activeCollaborators.find(p => p.id === q.collaboratorId)?.name ?? (q.collaboratorId ? 'Colaborador selecionado' : 'Todos')
  const status = q.operationalStatus === 'PRODUCTION' ? 'Em produção' : q.operationalStatus === 'OPEN' ? 'Abertas' : q.operationalStatus ? statusLabel(q.operationalStatus) : 'Todas'
  const common = [
    'OS: ' + (q.search || 'Todas'), 'Situação: ' + status,
    'Prazo previsto: ' + dateBr(q.plannedStartFrom) + ' a ' + dateBr(q.plannedEndTo),
    'Colaborador: ' + person,
  ].join(' | ')
  const period = 'Apontamentos: ' + (q.timeEntryFrom ? entryDateBr(q.timeEntryFrom) : 'Sem limite') + ' a ' + (q.timeEntryTo ? entryDateBr(q.timeEntryTo) : 'Sem limite')
  const generated = 'Data-base: ' + new Date(report.generatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  return buildProductionPendingWorkbook(report.pending, report.pending.activeCollaborators.map(p => p.name), wb => {
    // Preserva os nomes, fórmulas, tabelas e validação de dados das três abas existentes.
    for (const sheet of wb.worksheets) {
      sheet.getCell('A2').value = generated + ' | Saldo acumulado por atividade'
      sheet.getCell('A3').value = common + ' | Distribuição: ' + allocationLabel[q.allocation]
    }
    function addSheet(name: string, labels: string[], widths: number[], subtitle: string) {
      const sheet = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 4 }] })
      widths.forEach((width, i) => { sheet.getColumn(i + 1).width = width })
      sheet.mergeCells(1, 1, 1, labels.length)
      sheet.getCell('A1').value = name
      sheet.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } }
      sheet.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF263746' } }
      sheet.getRow(1).height = 28
      sheet.getCell('A2').value = generated + ' | ' + subtitle
      sheet.getCell('A3').value = common + ' | ' + period + (q.onlyExceeded ? ' | Somente esteiras com excedente' : '')
      sheet.getRow(4).values = labels
      sheet.getRow(4).eachCell(cell => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF263746' } }
        cell.alignment = { wrapText: true }
      })
      sheet.getRow(4).height = 28
      return sheet
    }
    const progress = addSheet('Evolução das Esteiras',
      ['Nível','OS','Esteira','Tarefa','Setor','Atividade','Situação','Início previsto','Fim previsto','Colaborador','Previsto','Realizado no recorte','Saldo do recorte','Excedente','Evolução','Eficiência','Classificação'],
      [15,16,35,30,25,42,25,18,18,28,16,20,19,16,16,16,26], 'Hierarquia: não somar níveis diferentes. Saldo do recorte não é carga pendente acumulada.')
    const entries = addSheet('Apontamentos',
      ['OS','Esteira','Tarefa','Setor','Atividade','Data de realização','Colaborador','Duração','Quantidade','Observações','Justificativa'],
      [16,35,30,25,42,20,28,16,16,55,55], 'Apontamentos do recorte selecionado')
    type Metric = { plannedMinutes: number; realizedMinutes: number; remainingMinutes: number; exceededMinutes: number; progressPercent: number; timeEfficiency: { efficiencyPct: number | null; status: string | null } }
    function append(level: string, keys: string[], metric: Metric, status = '', collaborator = '', start?: string | null, end?: string | null) {
      const row = progress.addRow([level, ...keys, status, start ? new Date(start + 'T00:00:00Z') : null, end ? new Date(end + 'T00:00:00Z') : null, collaborator, hours(metric.plannedMinutes), hours(metric.realizedMinutes), hours(metric.remainingMinutes), hours(metric.exceededMinutes), metric.progressPercent / 100, metric.timeEfficiency.efficiencyPct == null ? null : metric.timeEfficiency.efficiencyPct / 100, metric.timeEfficiency.status ?? ''])
      for (const i of [8,9]) row.getCell(i).numFmt = 'dd/mm/yyyy'
      for (const i of [11,12,13,14]) row.getCell(i).numFmt = '[h]:mm'
      for (const i of [15,16]) row.getCell(i).numFmt = '0.0%'
      if (level !== 'Atividade') row.font = { bold: true }
    }
    for (const item of report.progress.items) {
      const os = item.conveyorCode ?? item.conveyorName
      const keys = [os,item.conveyorName]
      append('Esteira', [...keys,'','',''], item, statusLabel(item.operationalStatus), '', item.plannedStartDate, item.plannedEndDate)
      for (const task of item.tasks) {
        append('Tarefa', [...keys,task.taskName,'',''], task)
        for (const sector of task.sectors) {
          append('Setor', [...keys,task.taskName,sector.sectorName,''], sector)
          for (const activity of sector.activities) {
            const path = [...keys,task.taskName,sector.sectorName,activity.activityName]
            append('Atividade', path, activity, activity.status, activity.collaboratorName ?? '')
            for (const entry of activity.timeEntries) {
              const row = entries.addRow([...path,entryDateBr(entry.entryDate),entry.collaboratorName,hours(entry.durationMinutes),entry.executedQuantity ?? null,entry.notes ?? '',entry.justification ?? ''])
              row.getCell(8).numFmt = '[h]:mm'
            }
          }
        }
      }
    }
    progress.autoFilter = { from: 'A4', to: 'Q' + Math.max(4, progress.rowCount) }
    entries.autoFilter = { from: 'A4', to: 'K' + Math.max(4, entries.rowCount) }
  })
}
