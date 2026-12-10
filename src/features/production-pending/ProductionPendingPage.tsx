import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { CollaboratorMultiSelectStrip } from '../../components/collaborators/CollaboratorMultiSelectStrip'
import { summarizeSelectedPendingPeople } from './summarizeSelectedPendingPeople'
import { PageCanvas } from '../../components/ui/PageCanvas'
import { formatHumanMinutes } from '../../lib/formatters'
import { fetchProductionPending, exportProductionPending, type PendingQuery, type PendingReport } from '../../services/production-pending/productionPendingApiService'

const initial: PendingQuery = { os: '', status: 'PRODUCTION', allocation: 'ALL' }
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
export function ProductionPendingPage() {
  const [draft, setDraft] = useState<PendingQuery>(initial)
  const [query, setQuery] = useState<PendingQuery>(initial)
  const [report, setReport] = useState<PendingReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [exportError, setExportError] = useState('')
  const [tab, setTab] = useState<Tab>('Resumo Geral')
  const [detailOs, setDetailOs] = useState('')
  const [detailPerson, setDetailPerson] = useState('')
  const [selectedPeople, setSelectedPeople] = useState<string[]>([])
  const [page, setPage] = useState(0)
  useEffect(() => {
    let active = true
    void fetchProductionPending(query).then(data => { if (active) setReport(data) })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Não foi possível consultar as pendências.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [query])
  function search(e: FormEvent) {
    e.preventDefault()
    setLoading(true); setReport(null); setError(''); setExportError(''); setPage(0); setDetailOs(''); setDetailPerson(''); setSelectedPeople([])
    setQuery({ ...draft, os: draft.os.trim() })
  }
  async function download() {
    setExportError(''); setExporting(true)
    try { await exportProductionPending(query) }
    catch (e) { setExportError(e instanceof Error ? e.message : 'Não foi possível exportar.') }
    finally { setExporting(false) }
  }
  function drill(os: string, person: string) { setDetailOs(os); setDetailPerson(person); setPage(0); setTab('Atividades Pendentes') }
  const details = report?.items.filter(r => (!detailOs || r.conveyorId === detailOs) &&
    (!detailPerson || (r.allocation === 'ASSIGNED' ? r.assignees[0]?.id : r.allocation) === detailPerson)) ?? []
  const peopleSummary = summarizeSelectedPendingPeople(report?.people ?? [], selectedPeople)
  return <PageCanvas>
    <header className="sgp-header-card"><h1 className="sgp-page-title">Pendências de Produção</h1>
      <p className="sgp-page-lead">Carga de trabalho faltante por esteira, colaborador e atividade.</p></header>
    <form onSubmit={search} className="sgp-panel !p-4">
      <div className="grid gap-4 md:grid-cols-3">
        <label className="text-sm text-slate-300">OS / Esteira<input className={field} value={draft.os} maxLength={200} placeholder="Código ou nome" onChange={e => setDraft(v => ({ ...v, os: e.target.value }))} /></label>
        <label className="text-sm text-slate-300">Situação da esteira<select className={field} value={draft.status} onChange={e => setDraft(v => ({ ...v, status: e.target.value }))}>
          <option value="PRODUCTION">Em produção (a iniciar e em andamento)</option><option value="OPEN">Todas abertas (inclui planejamento)</option><option value="A_INICIAR">A iniciar</option><option value="EM_ANDAMENTO">Em andamento</option><option value="AGUARDANDO_PLANEJAMENTO">Aguardando planejamento</option><option value="EM_PLANEJAMENTO">Em planejamento</option>
        </select></label>
        <label className="text-sm text-slate-300">Distribuição<select className={field} value={draft.allocation} onChange={e => setDraft(v => ({ ...v, allocation: e.target.value }))}>
          <option value="ALL">Todas</option><option value="ASSIGNED">Com colaborador único</option><option value="UNASSIGNED">Sem colaborador definido</option><option value="MULTIPLE">Múltiplos colaboradores</option>
        </select></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="submit" className="sgp-cta-primary disabled:opacity-50" disabled={loading || exporting}>Pesquisar / atualizar</button>
        <button type="button" className="sgp-cta-secondary disabled:opacity-50" disabled={loading || exporting || !report} onClick={() => void download()}>{exporting ? 'Exportando…' : 'Exportar Excel'}</button>
      </div>
      <p className="mt-2 text-xs text-slate-400">Saldo acumulado por atividade aberta; horas de atividades excedidas não compensam outras pendências. Designação direta única = distribuída; múltiplos ou sem designação direta = a distribuir.</p>
      {exportError && <p role="alert" className="mt-2 text-sm text-red-300">{exportError}</p>}
    </form>
    {loading && <p role="status" className="text-sm text-slate-400">Consultando pendências…</p>}
    {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    {report && !loading && <>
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
          <div className="sgp-panel !p-3 space-y-2">
            <p className="text-sm font-medium text-slate-300">Colaboradores / distribuição</p>
            <CollaboratorMultiSelectStrip
              options={report.people.map(p => ({ id: p.key, label: p.name }))}
              selectedIds={selectedPeople}
              onChange={setSelectedPeople}
              emptyHint="Todos os colaboradores e grupos de distribuição."
              aria-label="Adicionar colaborador ao filtro de pendências"
            />
            {selectedPeople.length > 0 && <p className="text-xs text-slate-400">{peopleSummary.people.map(p => p.name).join(' · ')}</p>}
            <p className="text-sm text-slate-400">{peopleSummary.count} atividades · {fmt(peopleSummary.minutes)}</p>
          </div>
          <ReportTable headers={['Colaborador', 'Atividades pendentes', ...report.conveyors.map(c => c.os), 'Total de horas']}>
          {peopleSummary.people.map(p => <tr key={p.key} className={rowClass}><td className={cell}><button type="button" className="font-semibold underline" onClick={() => drill('', p.key)}>{p.name}</button></td><td className={cell}>{p.count}</td>{report.conveyors.map(c => <td key={c.id} className={cell}>{fmt(p.byOs[c.id] ?? 0)}</td>)}<td className={cell}>{fmt(p.minutes)}</td></tr>)}
          <tr className={rowClass + ' font-bold'}><td className={cell}>TOTAL</td><td className={cell}>{peopleSummary.count}</td>{report.conveyors.map(c => <td key={c.id} className={cell}>{fmt(peopleSummary.byOs[c.id] ?? 0)}</td>)}<td className={cell}>{fmt(peopleSummary.minutes)}</td></tr>
          </ReportTable>
          <p className="text-xs text-slate-400">Filtro apenas desta aba. O Excel e os indicadores gerais respeitam os filtros principais da consulta.</p>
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
          <p className="text-xs text-slate-400">Os filtros desta aba são apenas para navegação; o Excel contém todas as abas e respeita os filtros principais da consulta.</p>
        </>}
      </section>
    </>}
  </PageCanvas>
}
