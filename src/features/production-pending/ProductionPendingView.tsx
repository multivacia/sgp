import { useState, type ReactNode } from 'react'
import { PendingPeopleChecklist } from './PendingPeopleChecklist'
import { includeActivePendingPeople, summarizeSelectedPendingPeople } from './summarizeSelectedPendingPeople'
import { formatHumanMinutes } from '../../lib/formatters'
import type { PendingReport } from '../../services/production-pending/productionPendingApiService'

const tabs = ['Resumo Geral', 'Por Colaborador', 'Atividades Pendentes'] as const
type Tab = typeof tabs[number]
const field = 'sgp-input-app mt-1 min-h-10 w-full px-3 py-2 text-sm'
const cell = 'px-3 py-3 align-top'
const fmt = formatHumanMinutes
function ReportTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return <div className="sgp-table-shell"><div className="overflow-x-auto">
    <table className="w-full border-collapse text-left text-sm text-slate-300">
      <thead><tr className="text-white" style={{ background: 'var(--sgp-gradient-header)' }}>
        {headers.map((h, i) => <th key={i} scope="col" className="whitespace-nowrap px-3 py-3 text-xs font-bold uppercase">{h}</th>)}
      </tr></thead><tbody>{children}</tbody>
    </table>
  </div></div>
}
const rowClass = 'sgp-table-row-hover border-t border-[color:var(--semantic-border-glass)]'
export function ProductionPendingView({ report }: { report: PendingReport }) {
  const [tab, setTab] = useState<Tab>('Resumo Geral')
  const [detailOs, setDetailOs] = useState('')
  const [detailPerson, setDetailPerson] = useState('')
  const [selectedPeople, setSelectedPeople] = useState<string[] | null>(null)
  const [page, setPage] = useState(0)
  function drill(os: string, person: string) { setDetailOs(os); setDetailPerson(person); setPage(0); setTab('Atividades Pendentes') }
  const details = report.items.filter(r => (!detailOs || r.conveyorId === detailOs) &&
    (!detailPerson || (r.allocation === 'ASSIGNED' ? r.assignees[0]?.id : r.allocation) === detailPerson))
  const availablePeople = includeActivePendingPeople(report.people, report.activeCollaborators)
  const peopleSummary = summarizeSelectedPendingPeople(availablePeople, selectedPeople)
  return <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Esteiras com pendências', String(report.conveyors.length)],
          ['Atividades pendentes', String(report.totals.count)],
          ['Horas faltantes', fmt(report.totals.minutes)],
          ['Horas a distribuir', fmt(report.totals.unassignedMinutes)],
        ].map(([label, value]) => <section key={label} className="sgp-panel !p-4"><p className="text-sm text-slate-400">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-100">{value}</p></section>)}
      </div>
      <p className="text-xs text-slate-400">Data-base: {new Date(report.generatedAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · Excel recalcula os mesmos filtros na hora da exportação.</p>
      <div role="tablist" aria-label="Visões de pendências" className="flex flex-wrap gap-2">
        {tabs.map(t => <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => { setTab(t); setPage(0); if (t === 'Atividades Pendentes') { setDetailOs(''); setDetailPerson('') } }} className={tab === t ? 'sgp-cta-primary' : 'sgp-cta-secondary'}>{t}</button>)}
      </div>
      <section role="tabpanel" aria-label={tab} className="space-y-3">
        {!report.items.length && <p className="text-sm text-slate-400">Nenhuma atividade com saldo positivo para os filtros.</p>}
        {tab === 'Resumo Geral' && <>
          <ReportTable headers={['OS / Esteira', 'Atividades pendentes', 'Horas faltantes', 'Horas a distribuir']}>
            {report.conveyors.map(c => <tr key={c.id} className={rowClass}><td className={cell}><button className="font-semibold underline" onClick={() => drill(c.id, '')}>{c.os}</button><div className="text-xs text-slate-400">{c.name}</div></td><td className={cell}>{c.count}</td><td className={cell}>{fmt(c.minutes)}</td><td className={cell}>{fmt(c.unassignedMinutes)}</td></tr>)}
            <tr className={rowClass + ' font-bold'}><td className={cell}>TOTAL</td><td className={cell}>{report.totals.count}</td><td className={cell}>{fmt(report.totals.minutes)}</td><td className={cell}>{fmt(report.totals.unassignedMinutes)}</td></tr>
          </ReportTable>
          <h2 className="font-semibold text-slate-100">Pendências por tarefa</h2>
          <ReportTable headers={['OS', 'Tarefa', 'Atividades', 'Horas faltantes']}>
            {report.tasks.map(t => <tr key={t.conveyorId + t.taskId} className={rowClass}><td className={cell}>{t.os}</td><td className={cell}>{t.task}</td><td className={cell}>{t.count}</td><td className={cell}>{fmt(t.minutes)}</td></tr>)}
          </ReportTable>
        </>}
        {tab === 'Por Colaborador' && <>
          <PendingPeopleChecklist people={availablePeople} selected={selectedPeople} onChange={setSelectedPeople} />
          <p className="text-sm text-slate-400">{peopleSummary.count} atividades · {fmt(peopleSummary.minutes)}</p>
          {peopleSummary.people.length === 0 && <p role="status" className="text-sm text-slate-400">Nenhum colaborador selecionado.</p>}
          <ReportTable headers={['Colaborador', 'Atividades pendentes', ...report.conveyors.map(c => c.os), 'Total de horas']}>
          {peopleSummary.people.map(p => <tr key={p.key} className={rowClass}><td className={cell}>{p.count > 0 ? <button type="button" className="font-semibold underline" onClick={() => drill('', p.key)}>{p.name}</button> : p.name}</td><td className={cell}>{p.count}</td>{report.conveyors.map(c => <td key={c.id} className={cell}>{fmt(p.byOs[c.id] ?? 0)}</td>)}<td className={cell}>{fmt(p.minutes)}</td></tr>)}
          <tr className={rowClass + ' font-bold'}><td className={cell}>TOTAL</td><td className={cell}>{peopleSummary.count}</td>{report.conveyors.map(c => <td key={c.id} className={cell}>{fmt(peopleSummary.byOs[c.id] ?? 0)}</td>)}<td className={cell}>{fmt(peopleSummary.minutes)}</td></tr>
          </ReportTable>
          <p className="text-xs text-slate-400">Seleção de navegação desta aba. Para filtrar o Excel, utilize os filtros gerais acima.</p>
        </>}
        {tab === 'Atividades Pendentes' && <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm text-slate-300">OS<select className={field} value={detailOs} onChange={e => { setDetailOs(e.target.value); setPage(0) }}><option value="">Todas</option>{report.conveyors.map(c => <option key={c.id} value={c.id}>{c.os}</option>)}</select></label>
            <label className="text-sm text-slate-300">Colaborador / distribuição<select className={field} value={detailPerson} onChange={e => { setDetailPerson(e.target.value); setPage(0) }}><option value="">Todos</option>{report.people.map(p => <option key={p.key} value={p.key}>{p.name}</option>)}</select></label>
            <span className="text-sm text-slate-400">{details.length} atividades · {fmt(details.reduce((s,r) => s + r.remainingMinutes,0))}</span>
          </div>
          <ReportTable headers={['OS', 'Tarefa', 'Setor', 'Atividade', 'Colaborador', 'Previsto', 'Realizado', 'Faltante']}>
            {details.slice(page * 100, (page + 1) * 100).map(r => <tr key={r.activityId} className={rowClass}><td className={cell}>{r.osCode || r.conveyorName}</td><td className={cell}>{r.task}</td><td className={cell}>{r.sector}</td><td className={cell}>{r.activity}</td><td className={cell}>{r.collaborator}{r.allocation === 'MULTIPLE' && <div className="text-xs text-slate-400">{r.assignees.map(a => a.name).join(', ')}</div>}</td><td className={cell}>{fmt(r.plannedMinutes)}</td><td className={cell}>{fmt(r.realizedMinutes)}</td><td className={cell + ' font-semibold'}>{fmt(r.remainingMinutes)}</td></tr>)}
          </ReportTable>
          <div className="flex items-center gap-3"><button className="sgp-cta-secondary disabled:opacity-40" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Anterior</button><span className="text-sm text-slate-400">Página {page + 1} de {Math.max(1, Math.ceil(details.length / 100))}</span><button className="sgp-cta-secondary disabled:opacity-40" disabled={(page + 1) * 100 >= details.length} onClick={() => setPage(p => p + 1)}>Próxima</button></div>
          <p className="text-xs text-slate-400">Detalhamento de navegação; o Excel utiliza os filtros gerais da consulta.</p>
        </>}
      </section>
  </>
}
