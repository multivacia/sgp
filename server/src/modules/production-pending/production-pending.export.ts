import ExcelJS from 'exceljs'
import type { PendingReport } from './production-pending.service.js'

const duration = (minutes: number) => minutes / 1440
const time = '[h]:mm'
const UNASSIGNED = 'Sem colaborador definido'
const MULTIPLE = 'Múltiplos colaboradores — a distribuir'
const dark = 'FF263746'
const totalFill = 'FFDCE8ED'
const font = { name: 'Carlito', size: 11 }
const detailHeaders = ['OS', 'Tarefa', 'Setor', 'Atividade pendente', 'Colaborador', 'Horas faltantes']
const osLabel = (value: string) => /^OS\s/i.test(value) ? value : 'OS ' + value
const key = (value: string) => value.toLocaleLowerCase('pt-BR')
function colLetter(n: number): string {
  let out = ''
  for (; n > 0; n = Math.floor((n - 1) / 26)) out = String.fromCharCode(65 + (n - 1) % 26) + out
  return out
}
// Excel interprets * and ? as wildcards and leading operators as comparisons.
const exact = (ref: string) => '"="&SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(' + ref + ',"~","~~"),"*","~*"),"?","~?")'
const formula = (expression: string, result: number): ExcelJS.CellFormulaValue => ({ formula: expression, result })

/** Reproduz Bravo_Pendencias_Consolidadas.xlsx, sem copiar dados ou filtros antigos.
 * As fórmulas leem a aba de atividades; o Excel é uma simulação offline, não uma importação.
 */
export async function buildProductionPendingWorkbook(
  report: PendingReport, activeCollaborators: string[] = [],
  appendSheets?: (workbook: ExcelJS.Workbook) => void,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  wb.calcProperties.fullCalcOnLoad = true
  const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(new Date(report.generatedAt))
  function header(s: ExcelJS.Worksheet, rowNumber: number, values: string[]) {
    const row = s.getRow(rowNumber)
    row.values = values
    row.height = 24.95
    for (let i = 1; i <= values.length; i++) {
      const c = row.getCell(i)
      c.font = { ...font, bold: true, color: { argb: 'FFFFFFFF' } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: dark } }
      c.alignment = { wrapText: true }
    }
  }
  function sheet(name: string, title: string, subtitle: string, labels: string[], widths: number[]) {
    const s = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 4 }], properties: { defaultRowHeight: 14.25 } })
    widths.forEach((width, i) => { const col = s.getColumn(i + 1); col.width = width; col.font = font })
    s.mergeCells(1, 1, 1, labels.length)
    const titleCell = s.getCell('A1')
    titleCell.value = title
    titleCell.font = { ...font, size: 14, bold: true, color: { argb: 'FFFFFFFF' } }
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: dark } }
    s.getRow(1).height = 30
    s.getCell('A2').value = subtitle
    header(s, 4, labels)
    return s
  }
  function total(s: ExcelJS.Worksheet, rowNumber: number, values: ExcelJS.CellValue[], durationCols: number[]) {
    const r = s.getRow(rowNumber); r.values = values; r.height = 15
    for (let i = 1; i <= values.length; i++) {
      const c = r.getCell(i); c.font = { ...font, bold: true }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: totalFill } }
      if (durationCols.includes(i)) c.numFmt = time
    }
  }

  // Preserve OS names, disambiguating only when two different records would share an Excel label.
  const osNames = new Map<string, string>()
  const usedOs = new Set<string>()
  for (const c of report.conveyors) {
    let label = osLabel(c.os)
    if (usedOs.has(key(label))) label += ' — ' + c.name
    if (usedOs.has(key(label))) label += ' — ' + c.id
    usedOs.add(key(label)); osNames.set(c.id, label)
  }
  const osFor = (id: string) => osNames.get(id)!
  const summary = sheet('Resumo Geral', 'BRAVO | Resumo geral de produção', 'Data-base: ' + date,
    ['Ordem de serviço', 'Atividades pendentes', 'Horas faltantes', 'Horas a distribuir'], [24, 54, 24, 24])
  const people = sheet('Por Colaborador', 'BRAVO | Carga pendente por colaborador', 'Horas por OS e total consolidado',
    ['Colaborador', 'Atividades pendentes', ...report.conveyors.map(c => osFor(c.id)), 'Total de horas'],
    [32, 24, ...report.conveyors.map(c => Math.max(20, osFor(c.id).length + 2)), 20])
  const detail = sheet('Atividades Pendentes', 'BRAVO | Atividades pendentes', 'Fonte: SGP+ • ' + date,
    detailHeaders, [21, 42, 24, 65, 32, 19])
  const detailRows = report.items.map(r => [osFor(r.conveyorId), r.task, r.sector, r.activity, r.collaborator, duration(r.remainingMinutes)])
  if (detailRows.length) {
    detail.addTable({
      name: 'Pendencias', ref: 'A4', headerRow: true, totalsRow: false,
      style: { theme: 'TableStyleMedium2', showRowStripes: true },
      columns: detailHeaders.map(name => ({ name, filterButton: true })),
      rows: detailRows,
    })
    header(detail, 4, detailHeaders)
  } else {
    detail.autoFilter = 'A4:F4'
  }
  for (let i = 5; i < 5 + detailRows.length; i++) {
    const row = detail.getRow(i); row.height = 33.95
    for (const j of [2, 3, 4]) row.getCell(j).alignment = { wrapText: true }
    row.getCell(6).numFmt = time
  }
  const last = Math.max(5, 4 + detailRows.length)
  const ref = (c: string) => "'Atividades Pendentes'!$" + c + '$5:$' + c + '$' + last
  const A = ref('A'), B = ref('B'), E = ref('E'), F = ref('F')
  const unassignedCriterion = '"' + UNASSIGNED + '"'
  const multipleCriterion = '"' + MULTIPLE + '"'

  report.conveyors.forEach((c, i) => {
    const n = i + 5; const os = exact('A' + n)
    summary.getRow(n).values = [osFor(c.id),
      formula('COUNTIFS(' + A + ',' + os + ',' + F + ',">0")', c.count),
      formula('SUMIF(' + A + ',' + os + ',' + F + ')', duration(c.minutes)),
      formula('SUMIFS(' + F + ',' + A + ',' + os + ',' + E + ',' + unassignedCriterion + ')+SUMIFS(' + F + ',' + A + ',' + os + ',' + E + ',' + multipleCriterion + ')', duration(c.unassignedMinutes))]
    summary.getCell('C' + n).numFmt = time; summary.getCell('D' + n).numFmt = time
  })
  const sumRow = 5 + report.conveyors.length
  const sumCol = (letter: string, end: number, result: number) =>
    end >= 5 ? formula('SUM(' + letter + '5:' + letter + end + ')', result) : 0
  total(summary, sumRow, ['TOTAL', sumCol('B', sumRow - 1, report.totals.count),
    sumCol('C', sumRow - 1, duration(report.totals.minutes)), sumCol('D', sumRow - 1, duration(report.totals.unassignedMinutes))], [3, 4])
  // As observações do original tinham valores de um PDF de 25/11/2026. Não repetir dados históricos.
  summary.mergeCells(sumRow + 2, 1, sumRow + 2, 4)
  summary.getCell(sumRow + 2, 1).value = 'Soma dos saldos positivos por atividade (sem compensação de excedentes).'
  summary.mergeCells(sumRow + 3, 1, sumRow + 3, 4)
  summary.getCell(sumRow + 3, 1).value = 'A distribuir: sem colaborador definido ou múltiplos colaboradores.'
  const taskHeader = sumRow + 5
  header(summary, taskHeader, ['OS', 'Tarefa', 'Atividades pendentes', 'Horas faltantes'])
  // Agrupar nomes iguais na mesma OS, pois são as duas dimensões visíveis do modelo.
  const taskGroups = new Map<string, { os: string; task: string; count: number; minutes: number }>()
  for (const t of report.tasks) {
    const os = osFor(t.conveyorId), k = JSON.stringify([key(os), key(t.task)])
    const group = taskGroups.get(k) ?? { os, task: t.task, count: 0, minutes: 0 }
    group.count += t.count; group.minutes += t.minutes; taskGroups.set(k, group)
  }
  const tasks = [...taskGroups.values()].sort((a,b) => a.os.localeCompare(b.os, 'pt-BR') || a.task.localeCompare(b.task, 'pt-BR'))
  tasks.forEach((t, i) => {
    const n = taskHeader + i + 1
    const os = exact('A' + n), task = exact('B' + n)
    summary.getRow(n).values = [t.os, t.task,
      formula('COUNTIFS(' + A + ',' + os + ',' + B + ',' + task + ',' + F + ',">0")', t.count),
      formula('SUMIFS(' + F + ',' + A + ',' + os + ',' + B + ',' + task + ')', duration(t.minutes))]
    summary.getCell('D' + n).numFmt = time
  })
  summary.autoFilter = { from: 'A' + taskHeader, to: 'D' + (taskHeader + tasks.length) }

  // O original inclui também colaboradores sem carga, para permitir redistribuição offline.
  const names = new Map<string, string>()
  for (const name of activeCollaborators) if (name.trim()) names.set(key(name), name)
  for (const p of report.people) names.set(key(p.name), p.name)
  names.set(key(UNASSIGNED), UNASSIGNED)
  const labels = [...names.values()].sort((a,b) => Number(a === UNASSIGNED || a === MULTIPLE) - Number(b === UNASSIGNED || b === MULTIPLE) || a.localeCompare(b, 'pt-BR'))
  const peopleByName = new Map(report.people.map(p => [key(p.name), p]))
  const totalColumn = report.conveyors.length + 3
  labels.forEach((name, i) => {
    const n = i + 5, p = peopleByName.get(key(name)), person = exact('A' + n)
    const values: ExcelJS.CellValue[] = [name, formula('COUNTIFS(' + E + ',' + person + ',' + F + ',">0")', p?.count ?? 0)]
    report.conveyors.forEach((c, j) => {
      const os = exact(colLetter(j + 3) + '$4')
      values.push(formula('SUMIFS(' + F + ',' + E + ',' + person + ',' + A + ',' + os + ')', duration(p?.byOs[c.id] ?? 0)))
    })
    values.push(report.conveyors.length ? formula('SUM(C' + n + ':' + colLetter(totalColumn - 1) + n + ')', duration(p?.minutes ?? 0)) : 0)
    people.getRow(n).values = values
    for (let j = 3; j <= totalColumn; j++) people.getCell(n, j).numFmt = time
  })
  const peopleTotal = 5 + labels.length
  total(people, peopleTotal, ['TOTAL', sumCol('B', peopleTotal - 1, report.totals.count),
    ...report.conveyors.map((c,i) => sumCol(colLetter(i + 3), peopleTotal - 1, duration(c.minutes))),
    sumCol(colLetter(totalColumn), peopleTotal - 1, duration(report.totals.minutes))],
    Array.from({ length: totalColumn - 2 }, (_, i) => i + 3))
  if (detailRows.length) {
    // Named range avoids Excel's 255-character inline list limit and cross-sheet validation restriction.
    wb.definedNames.add("'Por Colaborador'!$A$5:$A$" + (peopleTotal - 1), 'ColaboradoresPendencias')
    for (let row = 5; row <= last; row++) {
      detail.getCell(row, 5).dataValidation = {
        type: 'list', allowBlank: false, formulae: ['ColaboradoresPendencias'],
        showErrorMessage: true, errorStyle: 'stop', errorTitle: 'Colaborador inválido', error: 'Selecione um colaborador da lista.',
      }
    }
  }
  appendSheets?.(wb)
  const raw = await wb.xlsx.writeBuffer()
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw)
}
