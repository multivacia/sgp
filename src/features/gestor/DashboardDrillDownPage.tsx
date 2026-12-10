import { useEffect, useMemo, useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useColorTheme } from '../../lib/theme/useColorTheme'
import { resolveDashboardChartTheme } from '../../components/dashboard/charts/dashboardChartTheme'
import { PageCanvas } from '../../components/ui/PageCanvas'
import { DashboardDateRangeFilter } from '../../components/dashboard/DashboardDateRangeFilter'
import { useAuth } from '../../lib/use-auth'
import { OPERATIONAL_BUCKET_LABELS } from '../../lib/backlog/operationalBuckets'
import { formatHumanMinutes } from '../../lib/formatters'
import { readStoredDashboardDateRange, persistDashboardDateRange, type DashboardDateRange } from '../../lib/dashboard/dashboardDateRange'
import { fetchDashboardOperationalDrillSummary, fetchExecutiveDashboard, fetchDashboardDrillDown, type DashboardOperationalDrillScope, type DashboardDrillScope, type DashboardDrillPage } from '../../services/dashboard/dashboardApiService'
import { buildDashboardDrillNodes, expandableDrillIds, visibleDrillRows, type DrillNode } from './dashboardDrillDownModel'

type View = 'operational' | 'executive'
type Mode = 'graph' | 'tree'
type Category = { key: DashboardDrillScope; label: string; value: number }
const order: DashboardOperationalDrillScope[] = ['em_elaboracao', 'aguardando_planejamento', 'em_planejamento', 'a_iniciar', 'em_andamento', 'em_atraso', 'finalizadas', 'canceladas']
const labels: Record<DashboardDrillScope, string> = {
  ...OPERATIONAL_BUCKET_LABELS, a_iniciar: 'A iniciar', em_andamento: 'Em andamento', ativas: 'Ativas',
}
const colors: Record<DashboardDrillScope, string> = {
  em_atraso: 'bg-rose-500', aguardando_planejamento: 'bg-amber-500', em_planejamento: 'bg-amber-400',
  a_iniciar: 'bg-amber-500', em_andamento: 'bg-sky-500', em_elaboracao: 'bg-slate-400', finalizadas: 'bg-emerald-500',
  canceladas: 'bg-slate-500', ativas: 'bg-sky-500',
}
const buttonClass = 'rounded-lg border border-white/10 px-3 py-2 text-sm transition hover:border-sgp-gold/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sgp-gold disabled:opacity-40'
const duration = (v: number | null) => v == null ? '—' : formatHumanMinutes(v)
const modeKey = 'sgp.dashboard.drillMode'
function initialMode(): Mode {
  try { return localStorage.getItem(modeKey) === 'tree' ? 'tree' : 'graph' } catch { return 'graph' }
}
function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" role="tab" aria-selected={selected} onClick={onClick}
    className={buttonClass + (selected ? ' border-sgp-gold bg-sgp-app-panel-deep font-bold text-sgp-gold' : ' text-slate-400')}>{children}</button>
}
function CategoryChart({ categories, selected, onSelect, enabled, view }: { categories: Category[]; selected: DashboardDrillScope | null; onSelect: (key: DashboardDrillScope) => void; enabled: boolean; view: View }) {
  const { themeId } = useColorTheme()
  const chart = useMemo(() => resolveDashboardChartTheme(), [themeId])
  // A rosca representa categorias mutuamente exclusivas. No gerencial, atraso
  // integra as ativas e por isso permanece em barras, sem somar populações sobrepostas.
  if (view === 'operational') {
    const rows = categories.map(c => ({ ...c, fill: c.key === 'a_iniciar' ? '#d97706' :
      c.key === 'em_andamento' || c.key === 'ativas' ? chart.bucketFill.em_execucao : chart.bucketFill[c.key] }))
    const slices = rows.filter(c => c.value > 0)
    const total = rows.reduce((sum, c) => sum + c.value, 0)
    const selectCategory = (c: Category) => { if (enabled && c.value > 0) onSelect(c.key) }
    return <div className="space-y-3">
      <p className="text-xs text-slate-400">Quantidade de esteiras por situação atual. Clique em uma fatia ou na legenda para detalhar.</p>
      {total > 0 ? <div className="mx-auto h-[300px] w-full max-w-lg">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={slices} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius="58%" outerRadius="88%"
              paddingAngle={slices.length > 1 ? 1 : 0}
              onClick={(_, index, e) => { e.stopPropagation(); const c = slices[index]; if (c) selectCategory(c) }}>
              {slices.map(c => <Cell key={c.key} fill={c.fill}
                fillOpacity={selected && selected !== c.key ? 0.45 : 1}
                className={enabled ? 'cursor-pointer transition-opacity hover:opacity-90' : ''}
                stroke="rgba(15,23,42,0.9)" strokeWidth={1}/>)}
            </Pie>
            <Tooltip contentStyle={chart.tooltipStyle} formatter={(value: unknown) => [Number(value) || 0, 'Esteiras']}/>
          </PieChart>
        </ResponsiveContainer>
      </div> : <p className="text-center text-sm text-slate-400">Nenhuma esteira cadastrada.</p>}
      <p className="text-center text-sm tabular-nums">Total: {total} esteiras</p>
      <ul className="flex flex-wrap justify-center gap-2">
        {rows.map(c => <li key={c.key}><button type="button" disabled={!enabled || !c.value}
          aria-pressed={selected === c.key} aria-label={c.label + ': ' + c.value + ' esteiras'}
          onClick={() => selectCategory(c)}
          className={buttonClass + ' inline-flex items-center gap-2 ' + (selected === c.key ? 'border-sgp-gold' : '')}>
          <span className="size-2.5 rounded-sm" style={{ backgroundColor: c.fill }} aria-hidden="true"/>
          {c.label} ({c.value})
        </button></li>)}
      </ul>
    </div>
  }
  const max = Math.max(1, ...categories.map(c => c.value))
  return <div className="space-y-3">
    {categories.map(c => <button type="button" key={c.key} disabled={!enabled || !c.value} aria-pressed={selected === c.key}
      onClick={() => onSelect(c.key)} className={buttonClass + ' block w-full text-left ' + (selected === c.key ? 'border-sgp-gold' : '')}>
      <span className="flex justify-between gap-3"><span>{c.label}</span><strong className="tabular-nums">{c.value} esteiras</strong></span>
      <span className="mt-2 block h-3 overflow-hidden rounded bg-sgp-app-panel-deep">
        <span className={'block h-full rounded ' + colors[c.key]} style={{ width: (c.value / max * 100) + '%' }} />
      </span>
    </button>)}
  </div>
}
function Metrics({ node, showPeriod }: { node: DrillNode; showPeriod: boolean }) {
  const metrics = [['Previsto', node.planned], ['Realizado', node.realized], ...(showPeriod ? [['No período', node.inPeriod] as const] : []), ['Saldo', node.remaining], ['Excedente', node.exceeded]] as const
  return <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-slate-400">
    {metrics.map(([label, val]) => <span key={label}>{label}: <strong className="text-slate-200">{duration(val)}</strong></span>)}
  </span>
}
function GraphDrill({ nodes, showPeriod, onReset }: { nodes: DrillNode[]; showPeriod: boolean; onReset: () => void }) {
  const [path, setPath] = useState<string[]>([])
  const ancestors: DrillNode[] = []
  let current = nodes
  for (const id of path) {
    const next = current.find(n => n.id === id)
    if (!next) break
    ancestors.push(next)
    current = next.children
  }
  const parent = ancestors.at(-1)
  const max = Math.max(1, ...current.map(n => n.kind === 'Apontamento' ? n.realized : n.remaining ?? 0))
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-2" aria-label="Caminho do detalhamento">
      <button type="button" className={buttonClass} onClick={onReset}>Situações</button>
      <button type="button" className={buttonClass} onClick={() => setPath([])}>Esteiras</button>
      {ancestors.map((n, i) => <button type="button" className={buttonClass} key={n.id} onClick={() => setPath(path.slice(0, i + 1))}>{n.name}</button>)}
      {ancestors.length > 0 && <button type="button" className={buttonClass} onClick={() => setPath(path.slice(0, -1))}>Voltar</button>}
    </div>
    <h3 className="font-bold text-slate-100">{parent ? parent.name : 'Esteiras da situação selecionada'}</h3>
    {parent && <><p className="text-xs text-slate-400">{parent.kind}{parent.subtitle ? ' · ' + parent.subtitle : ''}</p><Metrics node={parent} showPeriod={showPeriod}/></>}
    {current.length === 0 && <p className="text-sm text-slate-400">{parent?.kind === 'Atividade' ? 'Nenhum apontamento registrado.' : 'Nenhum nível inferior cadastrado.'}</p>}
    {current.length > 0 && <p className="text-xs text-slate-400">Barras: {current[0]?.kind === 'Apontamento' ? 'horas realizadas' : 'saldo de horas pendentes'}.</p>}
    {current.map(n => {
      const value = n.kind === 'Apontamento' ? n.realized : n.remaining ?? 0
      return <button type="button" key={n.id} className={buttonClass + ' block w-full text-left'} onClick={() => setPath([...ancestors.map(a => a.id), n.id])}>
        <span className="flex justify-between gap-3"><strong>{n.name}</strong><span className="text-xs text-slate-400">{n.kind} ›</span></span>
        {n.subtitle && <span className="block text-xs text-slate-400">{n.subtitle}</span>}
        <span className="my-2 block h-3 overflow-hidden rounded bg-sgp-app-panel-deep"><span className="block h-full rounded bg-sky-500" style={{ width: (value / max * 100) + '%' }}/></span>
        <Metrics node={n} showPeriod={showPeriod}/>
      </button>
    })}
  </div>
}
function TreeDrill({ nodes, showPeriod }: { nodes: DrillNode[]; showPeriod: boolean }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const rows = visibleDrillRows(nodes, expanded)
  function toggle(id: string) { setExpanded(old => { const next = new Set(old); if (next.has(id)) next.delete(id); else next.add(id); return next }) }
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2">
      <button type="button" className={buttonClass} onClick={() => setExpanded(new Set(expandableDrillIds(nodes)))}>Expandir tudo nesta página</button>
      <button type="button" className={buttonClass} onClick={() => setExpanded(new Set())}>Recolher tudo</button>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[650px] text-left text-sm">
        <thead className="text-xs text-slate-400"><tr><th className="p-2">Estrutura</th><th>Previsto</th><th>Realizado</th>{showPeriod && <th>No período</th>}<th>Saldo</th><th>Excedente</th></tr></thead>
        <tbody>{rows.map(({ node: n, depth }) => <tr key={n.id} className="border-t border-white/10">
          <td className="p-2" style={{ paddingLeft: 8 + depth * 18 }}>
            {n.children.length > 0 ? <button type="button" className="text-left hover:text-sgp-gold" aria-expanded={expanded.has(n.id)} onClick={() => toggle(n.id)}>{expanded.has(n.id) ? '▾' : '▸'} {n.name}</button> : <span>· {n.name}</span>}
            <span className="block text-xs text-slate-400">{n.kind}{n.subtitle ? ' · ' + n.subtitle : ''}</span>
          </td>
          <td>{duration(n.planned)}</td><td>{duration(n.realized)}</td>{showPeriod && <td>{duration(n.inPeriod)}</td>}<td>{duration(n.remaining)}</td><td>{duration(n.exceeded)}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </div>
}
export function DashboardDrillDownPage() {
  const { can } = useAuth()
  const canOp = can('dashboard.view_operational')
  const canExec = can('dashboard.view_executive')
  const canDetail = can('conveyors.create')
  const [view, setView] = useState<View>(() => canOp ? 'operational' : 'executive')
  const [mode, setMode] = useState<Mode>(initialMode)
  const [period, setPeriod] = useState<DashboardDateRange>(readStoredDashboardDateRange)
  const [categories, setCategories] = useState<Category[]>([])
  const [selected, setSelected] = useState<DashboardDrillScope | null>(null)
  const [offset, setOffset] = useState(0)
  const [detail, setDetail] = useState<DashboardDrillPage | null>(null)
  const [busy, setBusy] = useState(true)
  const [detailBusy, setDetailBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let active = true
    setBusy(true); setCategories([]); setError(null)
    const load = async () => {
      try {
        const next: Category[] = view === 'operational'
          ? await fetchDashboardOperationalDrillSummary().then(data => order.map(key => ({ key, label: labels[key], value: data.counts[key] })))
          : await fetchExecutiveDashboard(period).then(data => [
            { key: 'ativas', label: 'Ativas', value: data.totals.activeConveyors },
            { key: 'finalizadas', label: 'Concluídas no período', value: data.totals.completedInWindow },
            { key: 'em_atraso', label: 'Em atraso', value: data.totals.overdueConveyors },
          ])
        if (active) setCategories(next)
      } catch { if (active) setError('Não foi possível carregar o Dashboard. Tente atualizar.') }
      finally { if (active) setBusy(false) }
    }
    void load()
    return () => { active = false }
  }, [view, period, revision])

  useEffect(() => {
    let active = true
    setDetail(null); setDetailError(null)
    if (!selected || !canDetail) { setDetailBusy(false); return }
    setDetailBusy(true)
    void fetchDashboardDrillDown(view, period, selected, offset).then(data => {
      if (active) setDetail(data)
    }).catch(() => {
      if (active) setDetailError('Não foi possível carregar o detalhamento. Tente atualizar.')
    }).finally(() => { if (active) setDetailBusy(false) })
    return () => { active = false }
  }, [view, period, selected, offset, revision, canDetail])
  const nodes = useMemo(() => buildDashboardDrillNodes(detail?.items ?? [], period), [detail, period])
  const reset = () => { setSelected(null); setOffset(0); setDetail(null) }
  const select = (key: DashboardDrillScope) => { if (key !== selected) { setDetail(null); setOffset(0); setSelected(key) } }
  const changeView = (next: View) => { if (next !== view) { reset(); setCategories([]); setView(next) } }
  const apply = (next: DashboardDateRange) => { setDetail(null); setOffset(0); setPeriod(next); persistDashboardDateRange(next) }
  const changeMode = (next: Mode) => { setMode(next); try { localStorage.setItem(modeKey, next) } catch { /* preferência opcional */ } }
  const pageChange = (next: number) => { setDetail(null); setOffset(next) }
  const showPeriod = view === 'operational'
  const category = categories.find(c => c.key === selected)
  const total = detail?.total ?? 0
  const end = detail ? detail.offset + detail.items.length : 0

  return <PageCanvas>
    <header className="sgp-header-card max-w-6xl">
      <p className="text-xs font-bold uppercase tracking-widest text-sgp-gold">Gestão · Novo</p>
      <h1 className="sgp-page-title mt-3">Dashboard</h1>
      <p className="sgp-page-lead mt-1">Compare duas formas de aprofundar a análise das esteiras. O Dashboard anterior permanece disponível.</p>
    </header>
    <div className="mt-5 flex flex-wrap items-start gap-3">
      <div className="flex gap-2" role="tablist" aria-label="Visão do Dashboard">
        {canOp && <Choice selected={view === 'operational'} onClick={() => changeView('operational')}>Operacional</Choice>}
        {canExec && <Choice selected={view === 'executive'} onClick={() => changeView('executive')}>Gerencial</Choice>}
      </div>
      <DashboardDateRangeFilter value={period} onApply={apply} refreshing={busy || detailBusy}/>
      <button type="button" className={buttonClass} disabled={busy || detailBusy} onClick={() => { setDetail(null); setOffset(0); setRevision(r => r + 1) }}>Atualizar</button>
    </div>
    <div className="my-5 flex flex-wrap gap-2" role="tablist" aria-label="Modo de detalhamento">
      <Choice selected={mode === 'graph'} onClick={() => changeMode('graph')}>Navegação gráfica</Choice>
      <Choice selected={mode === 'tree'} onClick={() => changeMode('tree')}>Visão hierárquica</Choice>
    </div>
    <section className="sgp-panel max-w-6xl space-y-4" aria-label="Detalhamento das esteiras">
      <p className="text-xs text-slate-400">{showPeriod ? 'Situação atual das esteiras; o período indica horas realizadas no intervalo, sem alterar o acumulado.' : 'Ativas e atrasadas: situação atual (atrasadas fazem parte das ativas). Concluídas: data de conclusão no período.'}</p>
      {!canDetail && <p role="status" className="text-sm text-slate-400">Você pode consultar os indicadores, mas não possui a permissão de acesso à Evolução das Esteiras necessária para os apontamentos detalhados.</p>}
      {busy && <p role="status">Carregando indicadores…</p>}
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {!busy && !error && (mode === 'tree' || !selected) && <>
        <h2 className="font-bold text-slate-100">Esteiras por situação</h2>
        <CategoryChart categories={categories} selected={selected} onSelect={select} enabled={canDetail} view={view}/>
      </>}
      {selected && canDetail && <>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
          <h2 className="font-bold text-slate-100">{category?.label ?? labels[selected]}</h2>
          <button type="button" className={buttonClass} onClick={reset}>Voltar às situações</button>
        </div>
        {detailBusy && <p role="status">Carregando esteiras…</p>}
        {detailError && <p role="alert" className="text-rose-300">{detailError}</p>}
        {detail && <>
          <p className="text-xs text-slate-400">Exibindo {detail.items.length ? detail.offset + 1 : 0}–{end} de {total} esteiras. Horas acumuladas; saldo por atividade aberta, sem compensar excedentes.</p>
          {detail.items.length === 0 && <p>Nenhuma esteira encontrada nesta página.</p>}
          {nodes.length > 0 && (mode === 'graph'
            ? <GraphDrill key={selected + ':' + offset + ':' + revision} nodes={nodes} showPeriod={showPeriod} onReset={reset}/>
            : <TreeDrill key={selected + ':' + offset + ':' + revision} nodes={nodes} showPeriod={showPeriod}/>)}
          {nodes.length > 0 && <div className="rounded border border-white/10 p-3"><strong>Total das esteiras exibidas</strong><Metrics showPeriod={showPeriod} node={{
            id: 'total', name: 'Total', kind: 'Esteira', children: [],
            planned: nodes.reduce((s,n) => s + (n.planned ?? 0), 0),
            realized: nodes.reduce((s,n) => s + n.realized, 0), inPeriod: nodes.reduce((s,n) => s + n.inPeriod, 0),
            remaining: nodes.reduce((s,n) => s + (n.remaining ?? 0), 0), exceeded: nodes.reduce((s,n) => s + (n.exceeded ?? 0), 0),
          }}/></div>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={offset === 0} onClick={() => pageChange(Math.max(0, offset - 30))}>Página anterior</button>
            <button type="button" className={buttonClass} disabled={end >= total || !detail.items.length} onClick={() => pageChange(offset + 30)}>Próxima página</button>
          </div>
        </>}
      </>}
    </section>
  </PageCanvas>
}
