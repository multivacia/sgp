import ExcelJS from 'exceljs'
import type { PendingReport } from './production-pending.service.js'

const duration = (minutes: number) => minutes / 1440
const time = '[h]:mm'
export async function buildProductionPendingWorkbook(report: PendingReport): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(report.generatedAt))
  function header(sheet: ExcelJS.Worksheet, values: string[]) {
    const row = sheet.addRow(values)
    row.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF243B53' } }
    row.alignment = { wrapText: true, vertical: 'middle' }
    row.height = 30
    return row
  }
  function sheet(name: string, title: string, labels: string[], widths: number[]) {
    const s = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 4 }] })
    widths.forEach((width, i) => { s.getColumn(i + 1).width = width })
    s.addRow([title]).font = { bold: true, size: 16 }
    s.mergeCells(1, 1, 1, labels.length)
    s.addRow(['Data-base: ' + date + ' | Filtros: ' + report.query.status + ' / ' + (report.query.os || 'Todas as OS') + ' / ' + report.query.allocation])
    s.mergeCells(2, 1, 2, labels.length)
    s.addRow([])
    header(s, labels)
    return s
  }
  function total(s: ExcelJS.Worksheet, values: (string | number)[]) { const r = s.addRow(values); r.font = { bold: true }; return r }
  const summary = sheet('Resumo Geral', 'SGP+ | Resumo geral de produção', ['Ordem de serviço', 'Atividades pendentes', 'Horas faltantes', 'Horas a distribuir'], [36, 23, 22, 24])
  summary.getColumn(3).numFmt = time; summary.getColumn(4).numFmt = time
  for (const c of report.conveyors) summary.addRow([c.os, c.count, duration(c.minutes), duration(c.unassignedMinutes)])
  total(summary, ['TOTAL', report.totals.count, duration(report.totals.minutes), duration(report.totals.unassignedMinutes)])
  summary.addRow([])
  summary.addRow(['Saldo positivo por atividade; concluídas e dispensadas excluídas.'])
  summary.addRow(['Sem designação direta única (inclusive múltiplos responsáveis): a distribuir.'])
  summary.addRow([])
  header(summary, ['OS', 'Tarefa', 'Atividades pendentes', 'Horas faltantes'])
  for (const t of report.tasks) {
    const r = summary.addRow([t.os, t.task, t.count, duration(t.minutes)])
    r.getCell(3).numFmt = '0'; r.getCell(4).numFmt = time
    r.getCell(2).alignment = { wrapText: true }
  }
  const people = sheet('Por Colaborador', 'SGP+ | Carga pendente por colaborador',
    ['Colaborador', 'Atividades pendentes', ...report.conveyors.map(c => 'OS ' + c.os), 'Total de horas'],
    [46, 23, ...report.conveyors.map(() => 19), 22])
  for (let c = 3; c <= report.conveyors.length + 3; c++) people.getColumn(c).numFmt = time
  for (const p of report.people) people.addRow([p.name, p.count, ...report.conveyors.map(c => duration(p.byOs[c.id] ?? 0)), duration(p.minutes)])
  total(people, ['TOTAL', report.totals.count, ...report.conveyors.map(c => duration(c.minutes)), duration(report.totals.minutes)])
  const detail = sheet('Atividades Pendentes', 'SGP+ | Atividades pendentes',
    ['OS', 'Tarefa', 'Setor', 'Atividade pendente', 'Colaborador', 'Horas faltantes', 'Previsto', 'Realizado', 'Designados'], [20, 40, 28, 60, 46, 20, 18, 18, 55])
  for (const i of [6, 7, 8]) detail.getColumn(i).numFmt = time
  for (const r of report.items) {
    const row = detail.addRow([r.osCode || r.conveyorName, r.task, r.sector, r.activity, r.collaborator, duration(r.remainingMinutes), duration(r.plannedMinutes), duration(r.realizedMinutes), r.assignees.map(a => a.name).join(', ')])
    row.alignment = { vertical: 'top', wrapText: true }
  }
  detail.autoFilter = { from: 'A4', to: 'I' + Math.max(4, detail.rowCount) }
  total(detail, ['TOTAL', '', '', '', '', duration(report.totals.minutes)])
  return Buffer.from(await wb.xlsx.writeBuffer())
}
